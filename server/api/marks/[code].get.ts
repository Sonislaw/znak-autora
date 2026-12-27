export default defineEventHandler(async (event) => {
  const { code } = await findDeclaration(event)
  const { siteUrl } = useRuntimeConfig(event).public
  setHeader(event, 'Content-Type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'Content-Disposition', 'inline; filename="' + code + '.svg"')
  setHeader(event, 'Cache-Control', 'no-store')
  return declarationMark(code, siteUrl)
})
