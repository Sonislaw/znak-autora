export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected JSON' })
  }
  if (Number(getHeader(event, 'content-length')) > 24576) {
    throw createError({ statusCode: 413, statusMessage: 'Declaration too large' })
  }
  const limiter = event.context.cloudflare?.env?.PUBLISH_LIMIT
  const address = getHeader(event, 'cf-connecting-ip')
  if (limiter && address) {
    const { success } = await limiter.limit({ key: address })
    if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  const input = publicationSchema.safeParse(await readBody(event))
  if (!input.success) throw createError({ statusCode: 422, statusMessage: 'Invalid declaration' })

  const declaration = input.data
  const code = await registryRpc<string>(event, 'za_publish', {
    p_request_id: declaration.requestId,
    p_author: declaration.author,
    p_email: declaration.email,
    p_title: declaration.title,
    p_category: declaration.category,
    p_description: declaration.description,
    p_link: declaration.link,
    p_method: declaration.method,
    p_consent: declaration.consent,
  })
  if (!codePattern.test(code)) {
    throw createError({ statusCode: 502, statusMessage: 'Invalid publication response' })
  }
  return { code }
})
