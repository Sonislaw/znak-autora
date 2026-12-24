import { beforeAll, afterAll, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { testDatabase } from './support/database.mjs'

let db: PGlite
beforeAll(async () => { db = await testDatabase() }, 20000)
afterAll(async () => { await db.close() })

const insert = 'select public.za_publish($1,$2,$3,$4,$5,$6,$7,$8,$9) as code'
function sample() {
  return [crypto.randomUUID(), 'A. Printer', 'private@example.org', 'Art print', 'grafika', '', '', 'assisted', true]
}

it('limits publication to the server and excludes private fields from public results', async () => {
  const data = sample()
  await db.exec('set role anon')
  await expect(db.query(insert, data)).rejects.toMatchObject({ code: '42501' })
  await expect(db.query('select email from author_registry.declarations')).rejects.toMatchObject({ code: '42501' })
  await db.exec('set role service_role')
  const { rows } = await db.query<{ code: string }>(insert, data)
  const code = rows[0]!.code
  expect(code).toMatch(/^ZA-[0-9A-F]{12}$/)
  expect((await db.query(insert, data)).rows).toEqual(rows)
  data[3] = 'Changed title'
  await expect(db.query(insert, data)).rejects.toMatchObject({ code: 'PT409' })

  await db.exec('set role anon')
  const results = await db.query<{ result: { total: number, items: object[] } }>(
    "select public.za_search('printer','grafika',1,$1) as result", [code],
  )
  const { total, items } = results.rows[0]!.result
  expect(total).toBe(1)
  expect(items[0]).toMatchObject({ title: 'Art print', code })
  expect(items[0]).not.toHaveProperty('email')
  expect(items[0]).not.toHaveProperty('request_id')
})

it('rejects missing consent and unsupported values at the database boundary', async () => {
  await db.exec('set role service_role')
  for (const [index, value] of [[8, false], [4, 'unknown'], [6, 'javascript:void(0)'], [7, 'unknown']] as const) {
    const data = sample()
    data[index] = value
    await expect(db.query(insert, data)).rejects.toMatchObject({ code: 'PT422' })
  }
})

it('paginates without overlapping entries and searches author, title and code literally', async () => {
  await db.exec('set role service_role')
  for (let i = 1; i <= 13; i++) {
    const data = sample()
    data[2] = 'sample' + i + '@example.org'
    data[3] = 'Unique series % ' + i
    data[4] = 'fotografia'
    await db.query(insert, data)
  }
  await db.exec('set role anon')
  async function search(term: string, page = 1) {
    const { rows } = await db.query<{ items: { code: string }[] }>(
      "select public.za_search($1, 'fotografia', $2) -> 'items' as items", [term, page],
    )
    return rows[0]!.items
  }
  const first = await search('SERIES %')
  const second = await search('SERIES %', 2)
  expect(first).toHaveLength(12)
  expect(second).toHaveLength(1)
  expect(new Set([...first, ...second].map(entry => entry.code)).size).toBe(13)
  expect(await search(first[0]!.code.toLowerCase())).toEqual([first[0]])
  expect(await search('_')).toEqual([])
})
