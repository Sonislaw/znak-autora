import { createHash, randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { z } from 'zod'

export function newToken() {
  return randomBytes(32).toString('hex')
}

export function tokenDigest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

export async function privateInput<T>(event: H3Event, schema: z.ZodType<T>) {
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
  if (Number(getHeader(event, 'content-length')) > 24576) throw tooLarge()
  const raw = await readRawBody(event, false)
  if (!raw || raw.length > 24576) throw tooLarge()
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
    const bucket = (parsed.data as { action?: string }).action ?? 'mail'
    const { success } = await limiter.limit({ key: bucket + ':' + address })
    if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  return parsed.data
}
