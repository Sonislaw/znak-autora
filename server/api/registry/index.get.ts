import type { RegistryResults } from '#shared/registry'

export default defineEventHandler(async (event) => {
  const query = searchSchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid search' })
  setHeader(event, 'Cache-Control', 'no-store')
  return registryRpc<RegistryResults>(event, 'za_search', {
    p_query: query.data.q,
    p_category: query.data.kategoria,
    p_page: query.data.strona,
  })
})
