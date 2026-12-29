import type { H3Event } from 'h3'
import art from '#social-art'
import { renderPng } from './render-png'

type Format = 'svg' | 'png'
type State = 'active' | 'inactive'

export async function declarationMark(code: string, siteUrl: string, state: State = 'active') {
  const asset = await useStorage('assets:marks').getItemRaw<string | Uint8Array>('author-mark.svg')
  if (!asset) throw createError({ statusCode: 500, statusMessage: 'Mark template unavailable' })
  const template = typeof asset === 'string' ? asset : new TextDecoder().decode(asset)
  const inactive = state === 'inactive' ? { label: useAppConfig().pl.entry.inactive, font: art.sans } : undefined
  return personalizedMark(template, new URL('/d/' + code, siteUrl), inactive)
}

// The public URL must revalidate on every load. Cache the expensive artwork
// separately at the edge, never the decision whether a declaration is active.
export async function serveMark(event: H3Event, code: string, state: State, format: Format, embed: boolean) {
  const origin = new URL(useRuntimeConfig(event).public.siteUrl).origin
  const filename = code + '.' + format
  const version = 'v2-' + state
  const etag = 'W/"' + filename + '-' + version + '"'
  const type = format === 'svg' ? 'image/svg+xml; charset=utf-8' : 'image/png'
  setHeader(event, 'Content-Type', type)
  setHeader(event, 'Content-Disposition', 'inline; filename="' + filename + '"')
  if (embed) {
    setHeader(event, 'Cross-Origin-Resource-Policy', 'cross-origin')
    setHeader(event, 'Cache-Control', 'public, max-age=0, must-revalidate')
    setHeader(event, 'ETag', etag)
    if (getHeader(event, 'if-none-match')?.split(',').some(tag => tag.trim() === etag)) {
      return sendNoContent(event, 304)
    }
  }
  if (event.method === 'HEAD') return ''

  const cache = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default
  const key = origin + '/znak/' + filename + '?art=' + version
  const hit = await cache?.match(key).catch(() => undefined)
  if (hit) {
    setHeader(event, 'X-Mark-Cache', 'HIT')
    return new Uint8Array(await hit.arrayBuffer())
  }
  const svg = await declarationMark(code, origin, state)
  const body = format === 'svg' ? svg : await renderPng(svg, 2)
  if (cache) {
    const response = new Response(typeof body === 'string' ? body : body.slice(), {
      headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' },
    })
    event.waitUntil(cache.put(key, response).catch(() => undefined))
    setHeader(event, 'X-Mark-Cache', 'MISS')
  }
  return body
}
