// Dates of the last changes to the public pages, independent of request and build time.
const publicPages: Record<string, string> = {
  '/': '2026-12-27',
  '/o-projekcie': '2026-12-28',
  '/deklaracja': '2026-12-29',
  '/narzedzie': '2026-12-29',
  '/rejestr': '2026-12-27',
  '/dla-mediow': '2026-12-29',
  '/materialy': '2026-12-28',
  '/partnerzy': '2026-12-28',
  '/regulamin': '2026-12-27',
  '/polityka-prywatnosci': '2026-12-28',
}
const partSize = 10000
interface SitemapData {
  total: number
  codes: string[]
  dates: Record<string, string>
  latest: string | null
  partners: string | null
  parts: string[] | null
}

function xml(root: 'urlset' | 'sitemapindex', urls: { loc: string, lastmod: string }[]) {
  const tag = root === 'urlset' ? 'url' : 'sitemap'
  const entries = urls.map(({ loc, lastmod }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) {
      throw createError({ statusCode: 503, statusMessage: 'Sitemap date unavailable' })
    }
    return `  <${tag}><loc>${loc.replaceAll('&', '&amp;')}</loc><lastmod>${lastmod}</lastmod></${tag}>`
  })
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
  const { codes, total, dates, latest, partners, parts } = await registryRpc<SitemapData>(event, 'za_sitemap', {
    size: partSize, offset, index: !part,
  })
  if (page > 1 && offset >= total) throw createError({ statusCode: 404, statusMessage: 'Sitemap not found' })
  if (!dates || !Array.isArray(codes) || !codes.every(code => codePattern.test(code) && dates[code])) {
    throw createError({ statusCode: 503, statusMessage: 'Sitemap unavailable' })
  }

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-cache')
  const pages = Object.entries(publicPages).map(([path, date]) => {
    const changed = path === '/rejestr' ? latest : path === '/partnerzy' ? partners : null
    return { loc: origin + path, lastmod: changed && changed > date ? changed : date }
  })
  if (!part && total > partSize) {
    if (parts?.length !== Math.ceil(total / partSize)) {
      throw createError({ statusCode: 503, statusMessage: 'Sitemap index unavailable' })
    }
    const first = pages.map(entry => entry.lastmod).sort().at(-1)!
    return xml('sitemapindex', parts.map((date, i) => ({
      loc: origin + '/sitemap.xml?part=' + (i + 1),
      lastmod: i === 0 && first > date ? first : date,
    })))
  }
  const records = codes.map(code => ({ loc: origin + '/d/' + code, lastmod: dates[code]! }))
  return xml('urlset', page === 1 ? [...pages, ...records] : records)
})
