import { createHash, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { archivedFilm } from './archived-film.ts'
import { makeTestDatabase } from './postgres.ts'

const db = await makeTestDatabase()
const users = new Map<string, { id: string, email: string, aud: string, role: string, created_at: string }>()
const sessions = new Map<string, NonNullable<ReturnType<typeof users.get>>>()
const started = new Date().toISOString()
for (const email of ['tworca@example.test', 'drugi@example.test', 'moderator@example.test', 'recenzent@example.test']) {
  const id = randomUUID()
  users.set(email, { id, email, aud: 'authenticated', role: 'authenticated', created_at: started })
  await db.query('insert into auth.users (id) values ($1)', [id])
  if (email === 'moderator@example.test' || email === 'recenzent@example.test') {
    await db.query('insert into public.moderators (user_id) values ($1)', [id])
  }
}

for (const project of ['chromium', 'mobile']) {
  const { work, attempt } = archivedFilm(project)
  const fingerprint = createHash('sha256').update(JSON.stringify(['0.1', work, [], null, false])).digest('hex')
  await db.query('select public.publish_declaration($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [
    users.get('tworca@example.test')!.id, attempt, fingerprint, work, [], 'Bez użycia AI',
    'Oświadczenie archiwalne.', 'Potwierdzenie twórcy.', '0.1', work.title.toLowerCase(), false, null,
  ])
}

const rpcs = {
  publish_declaration: ['p_owner', 'p_attempt', 'p_fingerprint', 'p_work', 'p_tasks', 'p_signature',
    'p_statement', 'p_confirmation', 'p_rules_version', 'p_search_text', 'p_is_demo', 'p_replaces'],
  declaration_snapshot: ['p_number', 'p_is_demo'],
  withdraw_declaration: ['p_number', 'p_owner', 'p_reason', 'p_is_demo'],
  submit_report: ['p_attempt', 'p_number', 'p_requester', 'p_description', 'p_evidence', 'p_is_demo'],
  act_on_report: ['p_report', 'p_actor', 'p_attempt', 'p_action', 'p_reason', 'p_is_demo'],
} as const

async function body(request: IncomingMessage) {
  const parts: Buffer[] = []
  for await (const part of request) parts.push(Buffer.from(part))
  return JSON.parse(Buffer.concat(parts).toString('utf8')) as Record<string, unknown>
}

function json(response: ServerResponse, value: unknown, status = 200) {
  response.writeHead(status, { 'content-type': 'application/json' })
    .end(JSON.stringify(value, (_, field) => typeof field === 'bigint' ? String(field) : field))
}

async function respond(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url || '/', 'http://127.0.0.1:3156')
  const path = url.pathname
  if (path === '/health') return json(response, { ready: true })
  if (path === '/auth/v1/settings' && request.headers.apikey === 'test-publishable-key') {
    return json(response, { external: { email: true } })
  }
  if (path === '/auth/v1/otp') {
    const { email } = await body(request)
    if (typeof email !== 'string' || !users.has(email)) return json(response, { message: 'Test account required' }, 400)
    return json(response, {})
  }
  if (path === '/auth/v1/verify') {
    const { email, token } = await body(request)
    const user = users.get(String(email))
    if (!user || token !== '123456') return json(response, { message: 'Invalid OTP' }, 400)
    const exp = Math.floor(Date.now() / 1000) + 3600
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const access = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ exp, sub: user.id })}.${randomUUID()}`
    sessions.set(access, user)
    return json(response, { access_token: access, refresh_token: randomUUID(), expires_in: 3600, expires_at: exp, token_type: 'bearer', user })
  }
  if (path === '/auth/v1/user') {
    const user = sessions.get(request.headers.authorization?.replace(/^Bearer /, '') ?? '')
    return user ? json(response, user) : json(response, { message: 'No session' }, 401)
  }
  if (path === '/auth/v1/logout') return json(response, {})
  if (request.headers.apikey !== 'test-server-key') return json(response, { message: 'Denied' }, 403)

  if (path.startsWith('/rest/v1/rpc/')) {
    const name = path.split('/').at(-1) as keyof typeof rpcs
    if (!Object.hasOwn(rpcs, name)) return json(response, { message: 'Unknown RPC' }, 404)
    const payload = await body(request)
    const args = rpcs[name]
    const slots = args.map((_, index) => `$${index + 1}`).join(',')
    if (name === 'publish_declaration' || name === 'withdraw_declaration') {
      const { rows } = await db.query(`select * from public.${name}(${slots})`, args.map(arg => payload[arg]))
      return json(response, rows)
    }
    const { rows } = await db.query<{ value: unknown }>(`select public.${name}(${slots}) as value`, args.map(arg => payload[arg]))
    return json(response, rows[0]?.value)
  }
  if (path === '/rest/v1/moderators') {
    const user = url.searchParams.get('user_id')?.replace(/^eq\./, '')
    return json(response, (await db.query('select user_id from public.moderators where user_id = $1', [user])).rows)
  }
  if (path === '/rest/v1/declarations') {
    const rows = (await db.query<Record<string, unknown>>('select * from public.declarations order by issued_at desc, id desc')).rows
    const filters = ['owner_id', 'kind', 'signature', 'is_demo', 'search_text', 'number', 'attempt', 'fingerprint']
    const filtered = rows.filter(row => filters.every((column) => {
      const filter = url.searchParams.get(column)
      if (!filter) return true
      if (filter.startsWith('like.')) return String(row[column]).includes(filter.slice(6, -1))
      if (filter.startsWith('neq.')) return String(row[column]) !== filter.slice(4)
      return String(row[column]) === filter.slice(3)
    }))
    const offset = Number(url.searchParams.get('offset') ?? '0')
    const limit = Number(url.searchParams.get('limit') ?? '12')
    response.setHeader('content-range', `${offset}-${Math.max(offset, offset + Math.min(limit, filtered.length) - 1)}/${filtered.length}`)
    return json(response, filtered.slice(offset, offset + limit))
  }
  if (path === '/rest/v1/reports') {
    const { rows } = await db.query<{ owner_visible: boolean, declarations: { owner_id: string, is_demo: boolean } }>(`
      select r.*, to_jsonb(d) as declarations from public.reports r
      join public.declarations d on d.id = r.declaration_id order by r.created_at desc
    `)
    const owner = url.searchParams.get('declarations.owner_id')?.replace(/^eq\./, '')
    const demo = url.searchParams.get('declarations.is_demo')?.replace(/^eq\./, '')
    const filtered = rows.filter(row => (demo === undefined || String(row.declarations.is_demo) === demo)
      && (!owner || (row.owner_visible && row.declarations.owner_id === owner)))
    response.setHeader('content-range', `0-${Math.max(0, filtered.length - 1)}/${filtered.length}`)
    return json(response, filtered)
  }
  if (path === '/rest/v1/report_events') {
    const reportIds = (url.searchParams.get('report_id') ?? '').slice(4, -1).split(',')
    return json(response, (await db.query('select * from public.report_events where report_id = any($1::uuid[]) order by id', [reportIds])).rows)
  }
  return json(response, { message: 'Fixture route unavailable' }, 404)
}

const server = createServer((request, response) => {
  void respond(request, response).catch((error: { message?: string, code?: string }) => {
    if (!response.headersSent) json(response, { message: error.message, code: error.code }, 400)
  })
})
server.listen(3156, '127.0.0.1')
