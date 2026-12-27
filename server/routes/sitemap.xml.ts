const publicPages = ['/', '/o-projekcie', '/deklaracja', '/rejestr', '/dla-mediow', '/regulamin', '/polityka-prywatnosci']
const partSize = 10000

function xml(root: 'urlset' | 'sitemapindex', urls: string[]) {
  const tag = root === 'urlset' ? 'url' : 'sitemap'
  const entries = urls.map(url => '  <' + tag + '><loc>' + url.replaceAll('&', '&amp;') + '</loc></' + tag + '>')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<' + root + ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</' + root + '>',
  ].join('\n')
}

export default defineEventHandler(async (event) => {
  assertMethod(event, 'GET', true)
  const origin = new URL(useRuntimeConfig(event).public.siteUrl).origin
  const { part } = getQuery(event)
  if (part !== undefined && (typeof part !== 'string' || !/^[1-9]\d{0,4}$/.test(part))) {
    throw createError({ statusCode: 404, statusMessage: 'Sitemap not found' })
  }
  const page = Number(part ?? 1)
  const offset = (page - 1) * partSize
  const { codes, total } = await registryRpc<{ codes: string[], total: number }>(event, 'za_sitemap', {
    size: partSize, offset,
  })
  if (page > 1 && offset >= total) throw createError({ statusCode: 404, statusMessage: 'Sitemap not found' })
  if (!Array.isArray(codes) || !codes.every(code => codePattern.test(code))) {
    throw createError({ statusCode: 503, statusMessage: 'Sitemap unavailable' })
  }

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-cache')
  if (!part && total > partSize) {
    const count = Math.ceil(total / partSize)
    return xml('sitemapindex', Array.from({ length: count }, (_, i) => origin + '/sitemap.xml?part=' + (i + 1)))
  }

  // Publication dates do not track later edits, so a lastmod based on them would be misleading.
  const urls = page === 1 ? publicPages.map(path => origin + path) : []
  return xml('urlset', urls.concat(codes.map(code => origin + '/d/' + code)))
})
