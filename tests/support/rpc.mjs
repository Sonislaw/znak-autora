import { createServer } from 'node:http'
import { testDatabase } from './database.mjs'

const db = await testDatabase()
const server = createServer(async (req, res) => {
  if (req.url === '/ready') return res.end('ready')
  const publish = req.url === '/rest/v1/rpc/za_publish'
  const apiKey = req.headers.apikey
  if (req.method !== 'POST' || (!publish && req.url !== '/rest/v1/rpc/za_search')) {
    return res.writeHead(404).end()
  }
  if (apiKey !== (publish ? 'local-write' : 'local-read')) return res.writeHead(403).end()
  try {
    let raw = ''
    req.setEncoding('utf8')
    for await (const chunk of req) raw += chunk
    const input = JSON.parse(raw)
    const result = await db.transaction(async (tx) => {
      await tx.exec(publish ? 'set local role service_role' : 'set local role anon')
      if (publish) {
        return tx.query('select public.za_publish($1,$2,$3,$4,$5,$6,$7,$8,$9) as value', [
          input.p_request_id, input.p_author, input.p_email, input.p_title, input.p_category,
          input.p_description, input.p_link, input.p_method, input.p_consent,
        ])
      }
      return tx.query('select public.za_search($1,$2,$3,$4) as value', [
        input.p_query ?? '', input.p_category ?? '', input.p_page ?? 1, input.p_code ?? '',
      ])
    })
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result.rows[0].value))
  } catch (error) {
    const status = /^PT4\d\d$/.test(error.code) ? Number(error.code.slice(2)) : 500
    res.writeHead(status).end()
  }
})

server.listen(3976, '127.0.0.1')
