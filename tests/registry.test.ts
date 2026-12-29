import { beforeAll, afterAll, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import type { PGlite } from '@electric-sql/pglite'
import { testDatabase } from './support/database.mjs'
import { categories, descriptionLimit, entryCount, termsVersion } from '../shared/registry'

let db: PGlite
beforeAll(async () => { db = await testDatabase() }, 30000)
afterAll(async () => { await db.close() })

function key() {
  return randomBytes(32).toString('hex')
}
function example() {
  return {
    form: {
      requestId: crypto.randomUUID(), author: 'A. Printer', email: key().slice(0, 10) + '@example.org',
      title: 'Art print', category: 'grafika', description: '', link: '', method: 'assisted', consent: true, termsAccepted: true, termsVersion,
    },
    verify: key(), edit: key(), seed: key(),
  }
}
async function rpc(name: string, input: object) {
  const { rows } = await db.query<{ result: Record<string, string | boolean> }>(
    'select public.za_' + name + '($1) as result', [JSON.stringify(input)],
  )
  return rows[0]!.result
}
async function search(code: string) {
  const { rows } = await db.query<{ result: { total: number, items: object[] } }>(
    "select public.za_search('','',1,$1) as result", [code],
  )
  return rows[0]!.result
}
async function submit(data = example()) {
  await db.exec('set role service_role')
  const result = await rpc('submit', data)
  return String(result.code)
}
async function publish(data = example()) {
  const code = await submit(data)
  await rpc('confirm', { digest: data.verify, purpose: 'activate' })
  return code
}

it('keeps new declarations private, makes confirmation single-use and enforces idempotency', async () => {
  const data = example()
  const code = await submit(data)
  expect(code).toMatch(/^ZA-[0-9A-F]{12}$/)
  expect(await rpc('submit', data)).toEqual({ send: false })
  await expect(rpc('submit', { ...data, form: { ...data.form, title: 'Other' } })).rejects.toMatchObject({ code: 'PT409' })
  expect((await search(code)).total).toBe(0)
  await expect(rpc('open', { digest: data.edit })).rejects.toMatchObject({ code: 'PT410' })
  await expect(rpc('confirm', { digest: data.verify, purpose: 'transfer' })).rejects.toMatchObject({ code: 'PT410' })
  const confirm = { digest: data.verify, purpose: 'activate' }
  expect(await rpc('confirm', confirm)).toEqual({ code })
  await expect(rpc('confirm', confirm)).rejects.toMatchObject({ code: 'PT410' })
  await db.exec('set role anon')
  const { total, items } = await search(code)
  expect(total).toBe(1)
  expect(Object.keys(items[0]!).sort()).toEqual(['author','category','code','description','link','method','published_at','title'])
  await db.exec('reset role')
  const saved = await db.query('select terms_version, accepted_at is not null as accepted, verified_at is not null as verified from author_registry.declarations where code = $1', [code])
  expect(saved.rows[0]).toMatchObject({ terms_version: termsVersion, accepted: true, verified: true })
})

it('allows only server access to private operations and removes the old publication path', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    for (const operation of ['mark','submit','confirm','open','save','delete','discard','resend','report','admin','admin_auth','partners','admin_partners']) {
      await expect(rpc(operation, {})).rejects.toMatchObject({ code: '42501' })
    }
    await expect(db.query('select email from author_registry.declarations')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.reports')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.partners')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.issued_marks')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.admin_entries')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.admin_sessions')).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('select * from author_registry.links')).rejects.toMatchObject({ code: '42501' })
  }
  await db.exec('reset role')
  expect((await db.query("select count(*)::int as n from pg_proc where proname in ('za_publish','za_recover')")).rows[0]).toEqual({ n: 0 })
})

it('publishes and filters every category offered by the declaration form', async () => {
  for (const category of categories) {
    const data = example()
    data.form.category = category
    const code = await publish(data)
    const result = await db.query("select public.za_search($1, $2, 1) as result", [code, category])
    expect(result.rows[0]).toMatchObject({ result: { total: 1, items: [{ code, category }] } })
  }
})

it('rejects missing consent and unsupported values at the database boundary', async () => {
  for (const patch of [{ consent: false }, { termsAccepted: false }, { termsVersion: 'old' }, { category: 'unknown' }, { link: 'javascript:void(0)' }, { method: 'bad' }]) {
    const data = example()
    await expect(submit({ ...data, form: { ...data.form, ...patch } })).rejects.toMatchObject({ code: 'PT422' })
  }
})

it('returns only public fields and rejects attempts to change the verified address', async () => {
  const data = example()
  const code = await publish(data)
  const { email, requestId, ...form } = data.form
  const digest = data.edit
  const entry = await rpc('open', { digest })
  expect(Object.keys(entry).sort()).toEqual(['author','category','code','description','link','method','title'])
  const replacement = 'another@example.org'
  for (const input of [{ form: { ...form, email: replacement } }, { form, email: replacement }, { form: { ...form, email: null } }]) {
    await expect(rpc('save', { digest, ...input })).rejects.toMatchObject({ code: 'PT422' })
  }
  await expect(rpc('confirm', { digest, purpose: 'transfer' })).rejects.toMatchObject({ code: 'PT410' })
  await expect(rpc('save', { digest: data.verify, form })).rejects.toMatchObject({ code: 'PT410' })
  await expect(rpc('save', { digest, form: { ...form, termsAccepted: false } })).rejects.toMatchObject({ code: 'PT422' })
  expect(await rpc('save', { digest, form: { ...form, title: 'After verification' } })).toEqual({ code })
  await db.exec('reset role')
  const row = await db.query('select email, title from author_registry.declarations where request_id=$1', [requestId])
  expect(row.rows).toEqual([{ email, title: 'After verification' }])
})

it('expires unpublished records and retains the private link indefinitely after activation', async () => {
  const pending = example()
  await submit(pending)
  const live = example()
  const code = await publish(live)
  await db.exec('reset role')
  await db.query("update author_registry.links set expires_at=now()-interval '1 minute' where owner_id=$1", [pending.form.requestId])
  await db.query("update author_registry.declarations set submitted_at=now()-interval '25 hours' where request_id in ($1,$2)", [live.form.requestId,pending.form.requestId])
  await expect(rpc('resend', { requestId: pending.form.requestId })).rejects.toMatchObject({ code: 'PT410' })
  await expect(rpc('confirm', { digest: pending.verify, purpose: 'activate' })).rejects.toMatchObject({ code: 'PT410' })
  await db.exec('select author_registry.cleanup()')
  expect((await db.query('select * from author_registry.declarations where request_id=$1', [pending.form.requestId])).rows).toEqual([])
  const links = await db.query('select digest, purpose, isfinite(expires_at) as finite from author_registry.links where owner_id=$1', [live.form.requestId])
  expect(links.rows).toEqual([{ digest: live.edit, purpose: 'edit', finite: false }])
  expect(await rpc('open', { digest: live.edit })).toMatchObject({ code })
  expect((await search(code)).total).toBe(1)
})

it('limits messages to one mailbox even across Gmail aliases', async () => {
  for (let i = 0; i < 5; i++) {
    const item = example()
    item.form.email = 'example+' + i + '@gmail.com'
    await submit(item)
  }
  const last = example()
  last.form.email = 'Ex.ample@googlemail.com'
  await expect(submit(last)).rejects.toMatchObject({ code: 'PT429' })
})

it('reuses one private link across saves and revokes it on deletion without permitting recovery', async () => {
  const data = example()
  const code = await publish(data)
  const digest = data.edit
  const { email, requestId, ...form } = data.form
  const current = (await search(code)).items[0]!
  expect(await rpc('open', { digest })).toEqual(await rpc('open', { digest }))
  for (const title of ['First edit', 'Second edit']) {
    expect(await rpc('save', { digest, form: { ...form, title } })).toEqual({ code })
    expect((await search(code)).items[0]).toEqual({ ...current, title })
    expect(await rpc('open', { digest })).toMatchObject({ title, code })
  }
  await expect(rpc('recover', { code, email, edit: key() })).rejects.toMatchObject({ code: '42883' })
  await expect(rpc('delete', { digest, code: 'wrong' })).rejects.toMatchObject({ code: 'PT422' })
  expect(await rpc('delete', { digest, code })).toEqual({ deleted: true })
  expect((await search(code)).total).toBe(0)
  for (const op of ['open', 'save', 'delete']) {
    await expect(rpc(op, { digest, code, form })).rejects.toMatchObject({ code: 'PT410' })
  }
  await db.exec('reset role')
  for (const table of ['links', 'mail_quota']) {
    expect((await db.query('select * from author_registry.' + table + ' where owner_id=$1', [requestId])).rows).toEqual([])
  }
})

it('paginates without overlapping entries and searches author, title and code literally', async () => {
  for (let i = 1; i <= 13; i++) {
    const data = example()
    data.form.title = 'Unique series % ' + i
    data.form.category = 'fotografia'
    await publish(data)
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

it('inflects the Polish registry count, including teens and composite numbers', () => {
  for (const n of [0, 5, 11, 12, 13, 14, 21, 25, 100, 101, 112, 214]) expect(entryCount(n)).toBe(n + ' wpisów')
  for (const n of [2, 3, 4, 22, 23, 24, 102, 123]) expect(entryCount(n)).toBe(n + ' wpisy')
  expect(entryCount(1)).toBe('1 wpis')
})

it('allows a full story and enforces the description limit on publication and editing', async () => {
  const data = example()
  data.form.description = 'A'.repeat(descriptionLimit)
  const code = await publish(data)
  expect((await search(code)).items[0]).toMatchObject({ description: data.form.description })
  const { email, requestId, ...form } = data.form
  const description = data.form.description + '!'
  await expect(rpc('save', { digest: data.edit, form: { ...form, description } })).rejects.toMatchObject({ code: 'PT422' })
  const other = example()
  other.form.description = description
  await expect(submit(other)).rejects.toMatchObject({ code: 'PT422' })
})

it('keeps formatting private until publication and supports removing it without rewriting text', async () => {
  const data = example()
  data.form.description = 'Artist notes'
  const descriptionDoc = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: data.form.description, marks: [{ type: 'bold' }] },
  ] }] }
  const formatted = { ...data, form: { ...data.form, descriptionDoc } }
  const code = await submit(formatted)
  expect((await search(code)).items).toHaveLength(0)
  await expect(submit(data)).rejects.toMatchObject({ code: 'PT409' })
  await rpc('confirm', { digest: data.verify, purpose: 'activate' })
  expect((await search(code)).items[0]).toMatchObject({ descriptionDoc })
  expect(await rpc('open', { digest: data.edit })).toMatchObject({ descriptionDoc })
  const { email, requestId, ...form } = data.form
  await rpc('save', { digest: data.edit, form })
  expect((await search(code)).items[0]).not.toHaveProperty('descriptionDoc')
  expect((await search(code)).items[0]).toMatchObject({ description: data.form.description })
})

it('resends only a pending declaration to its original address with the original expiry and links', async () => {
  const data = example()
  const code = await submit(data)
  const requestId = data.form.requestId
  await db.exec('reset role')
  const ticket = async () => (await db.query('select digest,next_edit,delivery_seed,expires_at::text from author_registry.links where owner_id=$1', [requestId])).rows
  const before = await ticket()
  await db.exec('set role service_role')
  await expect(rpc('resend', { requestId: crypto.randomUUID() })).rejects.toMatchObject({ code: 'PT410' })
  expect(await rpc('resend', { requestId, email: 'different@example.org' })).toEqual({
    code, email: data.form.email, seed: data.seed, verify: data.verify, edit: data.edit,
  })
  await expect(rpc('resend', { requestId })).rejects.toMatchObject({ code: 'PT429' })
  await db.exec('reset role')
  expect(await ticket()).toEqual(before)
  await db.exec('set role service_role')
  expect(await rpc('confirm', { digest: data.verify, purpose: 'activate' })).toEqual({ code })
  await expect(rpc('resend', { requestId })).rejects.toMatchObject({ code: 'PT410' })
  expect(await rpc('open', { digest: data.edit })).toMatchObject({ code })
  await db.exec('reset role')
  expect(await ticket()).toEqual([{ digest: data.edit, delivery_seed: null, next_edit: null, expires_at: 'infinity' }])
})

it('accepts private reports once per request only for a published declaration', async () => {
  const data = example()
  const code = await submit(data)
  const form = {
    requestId: crypto.randomUUID(), code, details: 'Incorrect attribution', name: 'Reporter',
    email: 'reporter@example.org', goodFaith: true,
  }
  await expect(rpc('report', form)).rejects.toMatchObject({ code: 'PT410' })
  await rpc('confirm', { digest: data.verify, purpose: 'activate' })
  for (const invalid of [{ goodFaith: false }, { details: '   ' }, { email: 'invalid' }]) {
    await expect(rpc('report', { ...form, ...invalid })).rejects.toMatchObject({ code: 'PT422' })
  }
  const receipt = await rpc('report', form)
  expect(receipt).toEqual({ id: expect.any(String), notify: true })
  expect(await rpc('report', form)).toEqual({ id: receipt.id, notify: false })
  await expect(rpc('report', { ...form, details: 'Another issue' })).rejects.toMatchObject({ code: 'PT409' })
  expect(await rpc('report', { ...form, requestId: crypto.randomUUID(), name: '', email: '' })).toMatchObject({ notify: true })
  expect(JSON.stringify(await search(code))).not.toContain(form.details)
  expect(JSON.stringify(await rpc('open', { digest: data.edit }))).not.toContain(form.email)
  await db.exec('reset role')
  const stored = await db.query('select code, details, email from author_registry.reports where id=$1', [receipt.id])
  expect(stored.rows).toEqual([{ code, details: form.details, email: form.email }])
})

it('lists only public codes in the sitemap, with stable paging and no anonymous RPC access', async () => {
  await db.exec('set role service_role')
  const before = await rpc('sitemap', { offset: 0, size: 10000 })
  const pending = await submit()
  const published = await publish()
  const offset = Number(before.total)
  const publication = await db.query<{ day: string }>("select (now() at time zone 'Europe/Warsaw')::date::text as day")
  const day = publication.rows[0]!.day
  expect(await rpc('sitemap', { offset, size: 1, index: true })).toMatchObject({
    total: offset + 1, codes: [published], dates: { [published]: day }, latest: day,
  })
  expect(await rpc('sitemap', { offset: offset + 1, size: 1 })).toMatchObject({ total: offset + 1, codes: [], dates: {} })
  expect(JSON.stringify(await rpc('sitemap', { offset: 0, size: 10000 }))).not.toContain(pending)
  await db.exec('set role anon')
  await expect(rpc('sitemap', { offset: 0, size: 1 })).rejects.toMatchObject({ code: '42501' })
  await db.exec('reset role')
})

it('restricts admin codes by mailbox, time, attempts, single use and server-side session expiry', async () => {
  const email = 'info@andrzejsobczyk.pl'
  const session = key()
  const login = { action: 'adminLogin', email, challenge: key(), answer: key() }
  const verify = { action: 'adminVerify', session, challenge: login.challenge, answer: login.answer }
  const list = { action: 'adminList', session }
  await db.exec('set role service_role')
  await expect(rpc('admin', list)).rejects.toMatchObject({ code: 'PT401' })
  expect(await rpc('admin_auth', { ...login, email: 'unknown@example.org' })).toEqual({ send: false })
  expect(await rpc('admin_auth', login)).toEqual({ send: true, email })
  expect(await rpc('admin_auth', { ...login, challenge: key() })).toEqual({ send: false })
  for (let i = 0; i < 5; i++) {
    expect(await rpc('admin_auth', { ...verify, answer: key() })).toEqual({ verified: false })
  }
  expect(await rpc('admin_auth', verify)).toEqual({ verified: false })
  await db.exec("reset role; update author_registry.admin_challenges set attempts = 0, created_at = now() - interval '11 minutes'; set role service_role")
  expect(await rpc('admin_auth', verify)).toEqual({ verified: false })
  const challenge = key()
  await rpc('admin_auth', { ...login, challenge })
  expect(await rpc('admin_auth', { ...verify, challenge })).toEqual({ verified: true })
  expect(await rpc('admin_auth', { ...verify, challenge, session: key() })).toEqual({ verified: false })
  expect(await rpc('admin', list)).toHaveProperty('items')
  await db.exec("reset role; update author_registry.admin_sessions set expires_at = now() - interval '1 minute'; set role service_role")
  await expect(rpc('admin', list)).rejects.toMatchObject({ code: 'PT401' })
  await db.exec("reset role; update author_registry.admin_challenges set created_at = now() - interval '2 hours'; select author_registry.cleanup()")
  expect((await db.query('select * from author_registry.admin_sessions')).rows).toHaveLength(0)
  expect((await db.query('select * from author_registry.admin_challenges')).rows).toHaveLength(0)
})

it('preserves ownership, verification and visibility across concurrent moderation and creator edits', async () => {
  const data = example()
  const code = await submit(data)
  const session = key()
  const credentials = { challenge: key(), answer: key() }
  await rpc('admin_auth', { action: 'adminLogin', email: 'info@andrzejsobczyk.pl', ...credentials })
  await rpc('admin_auth', { action: 'adminVerify', ...credentials, session })
  const admin = (action: string, extra = {}) => rpc('admin', { action, session, code, ...extra })
  const pending = await admin('adminDetails')
  expect(pending.status).toBe('pending')
  const mark = (count = true) => rpc('mark', { code, count })
  expect(await mark()).toEqual({ status: 'missing' })
  expect(pending.mark_views).toBe(0)
  for (const action of ['adminHide', 'adminRestore', 'adminEdit']) {
    await expect(admin(action, { revision: pending.revision })).rejects.toMatchObject({ code: 'PT409' })
  }
  await rpc('confirm', { digest: data.verify, purpose: 'activate' })
  await expect(admin('adminDelete', { revision: pending.revision, confirmation: code })).rejects.toMatchObject({ code: 'PT409' })
  const { revision, published_at } = await admin('adminDetails')
  expect(await mark(false)).toEqual({ status: 'active', method: data.form.method })
  await Promise.all([mark(), mark(), mark()])
  expect(await admin('adminDetails')).toMatchObject({ mark_views: 3, revision })
  expect(await admin('adminList', { query: code })).toMatchObject({ items: [{ code, mark_views: 3 }] })
  await expect(admin('adminEdit', { revision, form: { ...data.form, email: 'other@example.org' } })).rejects.toMatchObject({ code: 'PT422' })
  const hidden = await admin('adminHide', { revision })
  expect(hidden).toMatchObject({ status: 'hidden', code, published_at })
  expect(await mark()).toEqual({ status: 'inactive' })
  expect((await search(code)).items).toHaveLength(0)
  expect(JSON.stringify(await rpc('sitemap', { offset: 0, size: 10000 }))).not.toContain(code)
  await expect(rpc('report', { code, requestId: crypto.randomUUID(), goodFaith: true })).rejects.toMatchObject({ code: 'PT410' })
  const { email, requestId, ...form } = data.form
  expect(await rpc('save', { digest: data.edit, form: { ...form, title: 'Private edit' } })).toEqual({ code, hidden: true })
  expect((await search(code)).total).toBe(0)
  await expect(admin('adminRestore', { revision: hidden.revision })).rejects.toMatchObject({ code: 'PT409' })
  expect(await rpc('open', { digest: data.edit })).toMatchObject({ hidden: true, code })
  const edited = await admin('adminDetails')
  const restored = await admin('adminRestore', { revision: edited.revision })
  expect(restored).toMatchObject({ title: 'Private edit', status: 'published', code, email, published_at })
  expect(restored.mark_views).toBe(4)
  expect(await mark()).toEqual({ status: 'active', method: data.form.method })
  const summary = JSON.stringify(await admin('adminList', { query: code }))
  for (const secret of [email, requestId, session, data.edit, data.seed]) expect(summary).not.toContain(secret)
  await expect(admin('adminDelete', { revision: restored.revision, confirmation: 'ZA-000000000000' })).rejects.toMatchObject({ code: 'PT422' })
  expect(await admin('adminDelete', { revision: restored.revision, confirmation: code })).toEqual({ deleted: true })
  expect(await mark()).toEqual({ status: 'inactive' })
  await expect(rpc('open', { digest: data.edit })).rejects.toMatchObject({ code: 'PT410' })
  await rpc('admin_auth', { action: 'adminLogout', session })
  await expect(admin('adminList')).rejects.toMatchObject({ code: 'PT401' })
  await db.exec('reset role')
  expect((await db.query('select * from author_registry.issued_marks where code=$1', [code])).rows).toEqual([{ code, views: null }])
})

it('keeps hidden partners private and preserves directory order, exact deletion and modification dates', async () => {
  const email = 'partner-unit@example.org'
  const session = key()
  const credentials = { challenge: key(), answer: key() }
  await db.exec("reset role; insert into author_registry.admin_accounts values ('partner-unit@example.org'); set role service_role")
  const list = () => rpc('partners', {})
  const admin = async (action: string, extra = {}) => {
    const response = await rpc('admin_partners', { action, session, ...extra })
    return response.items as unknown as Array<{ id: string, revision: number, name: string, created_at: string }>
  }
  await expect(admin('adminPartnerList')).rejects.toMatchObject({ code: 'PT401' })
  await rpc('admin_auth', { action: 'adminLogin', email, ...credentials })
  await rpc('admin_auth', { action: 'adminVerify', ...credentials, session })
  const a = { name: 'First Studio', city: 'Town', link: 'https://example.org/', description: 'Art prints' }
  const b = { name: 'Bookshop', city: '', link: '', description: '' }
  const first = (await admin('adminPartnerCreate', { form: { ...a, visible: false } }))[0]!
  expect(await list()).toEqual({ items: [] })
  expect((await rpc('sitemap', { size: 10, offset: 0 })).partners).toBeNull()
  await admin('adminPartnerCreate', { form: { ...b, visible: true } })
  expect(await list()).toEqual({ items: [b] })
  const { id, revision } = first
  const shown = (await admin('adminPartnerVisibility', { id, revision, visible: true }))[0]!
  expect(await list()).toEqual({ items: [a, b] })
  await expect(admin('adminPartnerDelete', { id, revision, confirmation: a.name })).rejects.toMatchObject({ code: 'PT409' })
  await expect(admin('adminPartnerDelete', { id, revision: shown.revision, confirmation: a.name.toLowerCase() })).rejects.toMatchObject({ code: 'PT422' })
  for (const invalid of [{ name: '   ' }, { description: 'a'.repeat(201) }, { link: 'file:///path' }]) {
    await expect(admin('adminPartnerCreate', { form: { ...b, ...invalid, visible: true } })).rejects.toMatchObject({ code: 'PT422' })
  }
  const updated = { ...a, name: 'Print studio', description: 'A'.repeat(200) }
  const saved = await admin('adminPartnerEdit', { id, revision: shown.revision, form: { ...updated, visible: true } })
  expect(saved[0]).toMatchObject({ id, name: updated.name, created_at: first.created_at })
  expect(await list()).toEqual({ items: [updated, b] })
  const last = (await admin('adminPartnerDelete', { id, revision: saved[0]!.revision, confirmation: updated.name }))[0]!
  await db.exec("reset role; update author_registry.partner_page set modified_on = date '2000-01-01'; set role service_role")
  await admin('adminPartnerVisibility', { id: last.id, revision: last.revision, visible: false })
  expect(await list()).toEqual({ items: [] })
  const day = await db.query<{ today: string }>("select (now() at time zone 'Europe/Warsaw')::date::text as today")
  expect((await rpc('sitemap', { size: 10, offset: 0 })).partners).toBe(day.rows[0]!.today)
  await rpc('admin_auth', { action: 'adminLogout', session })
  await expect(admin('adminPartnerList')).rejects.toMatchObject({ code: 'PT401' })
  await db.exec('reset role')
})
