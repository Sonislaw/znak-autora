import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeTestDatabase } from '../support/postgres'

const owner = randomUUID()
const other = randomUUID()
const moderator = randomUUID()
const reviewer = randomUUID()
const db = new PGlite()
const work = {
  name: 'Łucja Wydma', title: 'Ujęcia z lasu', kind: 'Fotografia', version: 'wydanie I',
  extent: 'part', scope: 'fotografie', exclude: 'okładka',
}

async function publish(attempt = randomUUID(), replaces: string | null = null, fingerprint = 'a'.repeat(64), actor = owner, input: object = work) {
  const { rows } = await db.query<{ number: string, status: string }>(
    'select number,status from public.publish_declaration($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
    [actor, attempt, fingerprint, input, ['noise'], 'AI tylko do redukcji szumu', 'Treść oświadczenia',
      'Potwierdzenie', '0.1', 'lucja wydma ujecia z lasu', true, replaces],
  )
  return rows[0]!
}

async function snapshot(number: string) {
  const { rows } = await db.query<{
    data: { entry: { status: string, scope: string, excluded: string, scope_snapshot: unknown }, replacement: string | null, events: { status: string }[] }
  }>('select public.declaration_snapshot($1,true) as data', [number])
  return rows[0]!.data
}

async function act(id: string, actor: string, action: string, attempt = randomUUID()) {
  return db.query<{ next: string }>(
    'select public.act_on_report($1,$2,$3,$4,$5,true) as next',
    [id, actor, attempt, action, 'Uzasadnienie przykładowej czynności.'],
  )
}

beforeAll(async () => {
  await makeTestDatabase(db)
  for (const user of [owner, other, moderator, reviewer]) {
    await db.query('insert into auth.users (id) values ($1)', [user])
  }
  await db.query('insert into public.moderators (user_id) values ($1), ($2)', [moderator, reviewer])
}, 20_000)

afterAll(async () => db.close())

describe('Migracje Supabase', () => {
  it('nadaje jeden numer przy współbieżnym ponowieniu', async () => {
    const attempt = randomUUID()
    const [first, second] = await Promise.all([publish(attempt), publish(attempt)])
    expect(first.number).toMatch(/^ZA-\d{4}-\d{4,}$/)
    expect(second.number).toBe(first.number)
    await expect(publish(attempt, null, 'b'.repeat(64))).rejects.toThrow('attempt_conflict')
    const detail = await snapshot(first.number)
    expect(detail.events.map(event => event.status)).toEqual(['active'])
  })

  it('zachowuje stały adres po korekcie i blokuje zapis obcego konta', async () => {
    const entry = await publish()
    await expect(publish(randomUUID(), entry.number, 'c'.repeat(64), other)).rejects.toThrow('declaration_missing')
    const correction = await publish(randomUUID(), entry.number)
    expect(await snapshot(entry.number)).toMatchObject({
      entry: { status: 'superseded' }, replacement: correction.number,
    })
    await expect(db.query(
      'select * from public.withdraw_declaration($1,$2,$3,true)', [correction.number, other, 'Wycofuję znak.'],
    )).rejects.toThrow('declaration_missing')
    await db.query('select * from public.withdraw_declaration($1,$2,$3,true)', [correction.number, owner, 'Błąd w deklaracji.'])
    expect(await snapshot(correction.number)).toMatchObject({ entry: { status: 'withdrawn' } })
  })

  it('chroni dane i funkcje zapisu przed rolami klienta', async () => {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`)
      try {
        await expect(db.query('select * from public.declarations')).rejects.toThrow(/permission denied/)
        await expect(publish()).rejects.toThrow(/permission denied/)
      } finally {
        await db.exec('reset role')
      }
    }
    await db.exec('set role service_role')
    try {
      expect((await publish()).status).toBe('active')
    } finally {
      await db.exec('reset role')
    }
  })

  it('migruje zakres bez utraty starszych opisów i utrwala pełny obraz nowych części', async () => {
    const original = await publish()
    const qualifier = 'Żółte łódki, świt – ' + 'Ł'.repeat(59)
    const outside = { id: 'cover', label: 'okładka', qualifier }
    const inside = { id: 'image', label: 'zdjęcie główne', qualifier }
    const details = {
      schemaVersion: 2, profileVersion: '1.0', included: [inside], excluded: [outside],
      processes: [{ parts: ['image'], signature: 'AI tylko do redukcji szumu', tasks: ['noise'] }], details: [],
    }
    const next = {
      ...work, scope: `${inside.label} (${qualifier})`, exclude: `${outside.label} (${qualifier})`, snapshot: details,
    }
    const attempt = randomUUID()
    const corrected = await publish(attempt, original.number, 'b'.repeat(64), owner, next)
    expect(await publish(attempt, original.number, 'b'.repeat(64), owner, next)).toEqual(corrected)
    expect(await snapshot(original.number)).toMatchObject({
      entry: { status: 'superseded', scope: work.scope, excluded: work.exclude, scope_snapshot: null }, replacement: corrected.number,
    })
    expect(await snapshot(corrected.number)).toMatchObject({
      entry: { scope: next.scope, excluded: next.exclude, scope_snapshot: details },
    })
    await expect(publish(randomUUID(), null, 'a'.repeat(64), owner, { ...work, scope: next.scope }))
      .rejects.toThrow('declarations_scope_snapshot_check')
    await expect(db.query('update public.declarations set scope_snapshot = null where number = $1', [corrected.number]))
      .rejects.toThrow('immutable_scope_snapshot')
    await db.query('select * from public.withdraw_declaration($1,$2,$3,true)', [corrected.number, owner, 'Korekta zakresu.'])
    expect(await snapshot(corrected.number)).toMatchObject({ entry: { status: 'withdrawn', scope_snapshot: details } })
  })

  it('przechodzi zgłoszenie, wyjaśnienie, wycofanie i niezależne odwołanie', async () => {
    const entry = await publish()
    const id = randomUUID()
    const reporter = 'b'.repeat(64)
    await db.query('select public.submit_report($1,$2,$3,$4,$5,true)', [
      id, entry.number, reporter, 'Zgłoszona rozbieżność.', 'Opis materiału.',
    ])
    await expect(act(id, other, 'withdraw')).rejects.toThrow('moderator_required')
    await act(id, moderator, 'request_reply')
    await act(id, owner, 'reply')
    await act(id, moderator, 'withdraw')
    expect((await snapshot(entry.number)).entry.status).toBe('withdrawn')
    await act(id, owner, 'appeal')
    await expect(act(id, moderator, 'reverse')).rejects.toThrow('independent_reviewer_required')
    await act(id, reviewer, 'reverse')
    expect((await snapshot(entry.number)).entry.status).toBe('active')
  })

  it('ogranicza zgłoszenia i przy ponowieniu zwraca ich pierwotny numer', async () => {
    const entry = await publish()
    const attempts = Array.from({ length: 5 }, () => randomUUID())
    const submit = (attempt: string) => db.query<{ reference: string }>(
      'select public.submit_report($1,$2,$3,$4,$5,true) as reference',
      [attempt, entry.number, 'c'.repeat(64), 'Rozbieżność.', 'Materiał.'],
    )
    for (const attempt of attempts) await submit(attempt)
    expect((await submit(attempts[0]!)).rows[0]?.reference).toBe(attempts[0])
    await expect(submit(randomUUID())).rejects.toThrow('report_limit')
  })
})
