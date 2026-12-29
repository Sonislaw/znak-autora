import { createServer } from 'node:http'
import { testDatabase } from './database.mjs'

const db = await testDatabase()
// Isolate each browser project from the operator mailbox and its delivery limits.
await db.exec("insert into author_registry.admin_accounts values ('admin-chromium@example.org'), ('admin-mobile@example.org'), ('partners-chromium@example.org'), ('partners-mobile@example.org')")
const mail = []
const allowed = new Set(['za_mark', 'za_submit', 'za_confirm', 'za_open', 'za_save', 'za_delete', 'za_discard', 'za_search', 'za_sitemap', 'za_resend', 'za_report', 'za_admin', 'za_admin_auth', 'za_partners', 'za_admin_partners'])

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:3976')
  const respond = (value) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value))
  if (req.url === '/ready') return res.end('ready')
  // Only this loopback test double has a mailbox endpoint.
  if (url.pathname === '/mailbox') return respond(mail.filter(message => message.email === url.searchParams.get('email')))
  const name = url.pathname.slice('/rest/v1/rpc/'.length)
  const sending = url.pathname === '/functions/v1/registry-mail'
  if (req.method !== 'POST' || (!sending && !allowed.has(name))) return res.writeHead(404).end()
  if (req.headers.apikey !== (name === 'za_search' ? 'local-read' : 'local-write')) return res.writeHead(403).end()
  try {
    let raw = ''
    req.setEncoding('utf8')
    for await (const chunk of req) raw += chunk
    const input = JSON.parse(raw)
    if (sending) {
      if (input.email.startsWith('retry-') && mail.some(item => item.email === input.email)) return res.writeHead(502).end()
      if (input.email.startsWith('reject-')) return res.writeHead(502).end()
      mail.push(input)
      return respond({ sent: true })
    }
    const result = await db.transaction(async (tx) => {
      if (name === 'za_search') {
        await tx.exec('set local role anon')
        return tx.query('select public.za_search($1,$2,$3,$4) as value', [
          input.p_query ?? '', input.p_category ?? '', input.p_page ?? 1, input.p_code ?? '',
        ])
      }
      await tx.exec('set local role service_role')
      return tx.query('select public.' + name + '($1) as value', [JSON.stringify(input.p_input)])
    })
    respond(result.rows[0].value)
  } catch (error) {
    const status = /^PT4\d\d$/.test(error.code) ? Number(error.code.slice(2)) : 500
    if (status === 500) console.error(error.message)
    res.writeHead(status).end()
  }
})
server.listen(3976, '127.0.0.1')
