const previousHost = 'znak-autora.moje-miasto-to-trojmiasto.workers.dev'

export default defineEventHandler((event) => {
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  setHeader(event, 'Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
  if (/^\/(?:admin|potwierdz|edycja|deklaracja|zglos-naruszenie|rejestr|partnerzy|d|api)(?:[/?]|$)/.test(event.path)) {
    setHeader(event, 'Cache-Control', 'private, no-store')
  }
  if (/^\/(?:admin|potwierdz|edycja|zglos-naruszenie|api)(?:[/?]|$)/i.test(event.path)) {
    setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  }
  if (event.method !== 'GET' && event.method !== 'HEAD') return
  if (event.path.startsWith('/api/')) return

  const request = event.context.cloudflare?.url ?? getRequestURL(event)
  const site = new URL(useRuntimeConfig(event).public.siteUrl)
  if (/^\/faq\/?$/i.test(request.pathname)) {
    return sendRedirect(event, site.origin + '/o-projekcie' + request.search + '#pytania', 301)
  }
  if (request.hostname !== previousHost && request.host !== site.host && request.host !== 'www.' + site.host) return

  let path = request.pathname
  if (/^\/(?:admin|o-projekcie|rejestr|deklaracja|narzedzie|dla-mediow|materialy|partnerzy|regulamin|polityka-prywatnosci)\/*$/i.test(path)) {
    path = path.toLowerCase().replace(/\/+$/, '')
  }
  const entry = path.match(/^\/d\/(ZA-[A-F0-9]{12})\/*$/i)
  if (entry) path = '/d/' + entry[1]!.toUpperCase()
  if (request.origin !== site.origin || request.pathname !== path) {
    return sendRedirect(event, site.origin + path + request.search, 308)
  }
})
