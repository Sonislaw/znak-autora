import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { z } from 'zod'
import { documentByteLimit } from '#shared/description'

export const declarationBodyLimit = 24576 + documentByteLimit

export function newToken() {
  return randomBytes(32).toString('hex')
}

// The database retains the random seed only while publication is pending.
// The independent signing key never leaves the Worker.
export function publicationLinks(event: H3Event, seed: string) {
  const secret = useRuntimeConfig(event).registryLinkSecret
  if (secret.length < 32 || !/^[a-f0-9]{64}$/.test(seed)) {
    throw createError({ statusCode: 503, statusMessage: 'Mail configuration unavailable' })
  }
  const derive = (role: 'activate' | 'edit') =>
    createHmac('sha256', secret).update('za/links/v1/' + role + '/' + seed).digest('hex')
  return { verify: derive('activate'), edit: derive('edit') }
}

export function tokenDigest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

export async function privateInput<T>(event: H3Event, schema: z.ZodType<T>, scope = 'mail', maxBytes = 24576) {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const origin = getHeader(event, 'origin')
  const request = event.context.cloudflare?.url ?? getRequestURL(event)
  if (origin !== request.origin || (request.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(request.hostname))) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid origin' })
  }
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected JSON' })
  }
  const tooLarge = () => createError({ statusCode: 413, statusMessage: 'Payload too large' })
  if (Number(getHeader(event, 'content-length')) > maxBytes) throw tooLarge()
  const raw = await readRawBody(event, false)
  if (!raw || raw.length > maxBytes) throw tooLarge()
  let input
  try { input = JSON.parse(raw.toString('utf8')) } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid JSON' })
  }
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw createError({ statusCode: 422, statusMessage: 'Invalid data' })
  const limiter = event.context.cloudflare?.env?.PUBLISH_LIMIT
  const address = getHeader(event, 'cf-connecting-ip')
  if (limiter && address) {
    // Keep submission quotas separate from private actions on shared networks.
    const bucket = (parsed.data as { action?: string }).action ?? scope
    const { success } = await limiter.limit({ key: bucket + ':' + address })
    if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  return parsed.data
}
