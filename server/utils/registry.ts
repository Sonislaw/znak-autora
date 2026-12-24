import type { H3Event } from 'h3'
import { z } from 'zod'
import { categories, methods } from '#shared/registry'
import type { RegistryResults } from '#shared/registry'

const webLink = z.string().trim().max(2048).refine((value) => {
  if (!value) return true
  if (!/^https?:\/\/[^\s\\]+$/i.test(value)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password && Boolean(url.hostname)
  } catch {
    return false
  }
}).transform(value => value ? new URL(value).href : '').pipe(z.string().max(2048))

export const publicationSchema = z.strictObject({
  requestId: z.uuid(),
  author: z.string().trim().min(1).max(120),
  email: z.string().trim().max(254).pipe(z.email()),
  title: z.string().trim().min(1).max(180),
  category: z.enum(categories),
  description: z.string().trim().max(1000).default(''),
  link: webLink.default(''),
  method: z.enum(methods),
  consent: z.literal(true),
})

export const searchSchema = z.object({
  q: z.string().trim().max(180).default(''),
  kategoria: z.union([z.enum(categories), z.literal('')]).default(''),
  strona: z.coerce.number().int().min(1).max(1000000).default(1),
})

export const codePattern = /^ZA-[A-F0-9]{12}$/

export async function registryRpc<T>(event: H3Event, name: 'za_publish' | 'za_search', body: Record<string, unknown>) {
  const config = useRuntimeConfig(event)
  const { supabaseUrl, supabasePublishableKey } = config.public
  const apiKey = name === 'za_publish' ? config.supabaseSecretKey : supabasePublishableKey
  if (!supabaseUrl || !apiKey) {
    throw createError({ statusCode: 503, statusMessage: 'Registry unavailable' })
  }
  try {
    return await $fetch<T>('/rest/v1/rpc/' + name, {
      baseURL: supabaseUrl,
      method: 'POST',
      headers: { apikey: apiKey },
      body,
      timeout: 10000,
      retry: 0,
    })
  } catch (error) {
    const status = (error as { response?: Response }).response?.status
    if (status && [409, 422, 429].includes(status)) {
      throw createError({ statusCode: status, statusMessage: 'Publication rejected' })
    }
    throw createError({ statusCode: 503, statusMessage: 'Registry unavailable' })
  }
}

export async function findDeclaration(event: H3Event) {
  const code = getRouterParam(event, 'code')?.toUpperCase()
  if (code && codePattern.test(code)) {
    const { items } = await registryRpc<RegistryResults>(event, 'za_search', { p_code: code })
    if (items[0]?.code === code) return items[0]
  }
  throw createError({ statusCode: 404, statusMessage: 'Declaration not found' })
}
