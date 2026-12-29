import { serveMark } from '../../lib/mark-image'

// The registry's own previews and file downloads do not count as external views.
export default defineEventHandler(async (event) => {
  const { code } = await findDeclaration(event)
  const format = getQuery(event).format === 'png' ? 'png' : 'svg'
  setHeader(event, 'Cache-Control', 'no-store')
  return serveMark(event, code, 'active', format, false)
})
