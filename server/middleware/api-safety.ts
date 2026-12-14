export default defineEventHandler((event) => {
  if (!registryIsLive(event)) setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  if (!event.path.startsWith('/api/')) return

  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  if (getMethod(event) !== 'POST') return

  const origin = getRequestHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) {
    throw createError({ statusCode: 403, message: 'Wyślij formularz ze strony Znak Autora.' })
  }
  const contentType = getRequestHeader(event, 'content-type')?.split(';')[0]?.trim()
  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, message: 'Formularz wymaga danych JSON.' })
  }
  if (Number(getRequestHeader(event, 'content-length')) > bodyLimit(event)) {
    throw createError({ statusCode: 413, message: 'Dane formularza są za długie.' })
  }
})
