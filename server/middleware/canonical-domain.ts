const previousHost = 'znak-autora.moje-miasto-to-trojmiasto.workers.dev'

export default defineEventHandler((event) => {
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  setHeader(event, 'Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
  if (/^\/(?:potwierdz|edycja|deklaracja|zglos-naruszenie|rejestr|d|api)(?:[/?]|$)/.test(event.path)) {
    setHeader(event, 'Cache-Control', 'private, no-store')
  }
  if (event.method !== 'GET' && event.method !== 'HEAD') return
  if (event.path.startsWith('/api/')) return

  const request = event.context.cloudflare?.url ?? getRequestURL(event)
  const site = new URL(useRuntimeConfig(event).public.siteUrl)
  if (request.origin === site.origin) return
  if (request.hostname !== previousHost && request.host !== site.host) return

  return sendRedirect(event, site.origin + request.pathname + request.search, 308)
})
