export default defineEventHandler(async (event) => {
  const { code } = await findDeclaration(event)
  const { siteUrl } = useRuntimeConfig(event).public
  const asset = await useStorage('assets:marks').getItemRaw<string | Uint8Array>('author-mark-qr.svg')
  if (!asset) throw createError({ statusCode: 500, statusMessage: 'Mark template unavailable' })
  const template = typeof asset === 'string' ? asset : new TextDecoder().decode(asset)

  const target = new URL('/d/' + code, siteUrl)
  setHeader(event, 'Content-Type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'Content-Disposition', 'inline; filename="' + code + '.svg"')
  setHeader(event, 'Cache-Control', 'public, max-age=86400')
  return personalizedMark(template, target.href)
})
