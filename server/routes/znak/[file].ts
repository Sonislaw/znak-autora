import { serveMark } from '../../lib/mark-image'

type Result = { status: 'active' | 'inactive' | 'missing' }

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'X-Robots-Tag', 'noindex')
  assertMethod(event, 'GET', true)
  const file = getRouterParam(event, 'file') ?? ''
  const match = /^(ZA-[A-F0-9]{12})\.(svg|png)$/i.exec(file)
  const missing = () => createError({ statusCode: 404, statusMessage: 'Mark not found' })
  if (!match) throw missing()
  const code = match[1]!.toUpperCase()
  const format = match[2]!.toLowerCase() === 'png' ? 'png' : 'svg'
  const result = await registryRpc<Result>(event, 'za_mark', { code, count: event.method === 'GET' })
  if (result.status === 'missing') throw missing()
  return serveMark(event, code, result.status, format, true)
})
