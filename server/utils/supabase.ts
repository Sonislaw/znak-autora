import type { H3Event } from 'h3'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

// Keep the deployed binding names while reading them only on the server.
export function serviceSettings(event: H3Event) {
  const bindings = import.meta.dev ? undefined
    : event.context.cloudflare?.env as Record<string, string | undefined> | undefined
  const config = useRuntimeConfig(event)
  const setting = (name: string) => bindings?.[name] ?? process.env[name] ?? ''
  return {
    url: setting('NUXT_PUBLIC_SUPABASE_URL'),
    publishableKey: setting('NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    siteUrl: setting('NUXT_PUBLIC_SITE_URL'),
    live: String(setting('NUXT_PUBLIC_REGISTRY_LIVE')) === 'true',
    secretKey: config.supabaseSecretKey,
  }
}

export function registryIsLive(event: H3Event) {
  return serviceSettings(event).live
}

export function databaseEnabled(event: H3Event) {
  const { url, secretKey } = serviceSettings(event)
  return Boolean(url && secretKey)
}

export function authenticationEnabled(event: H3Event) {
  const { url, secretKey, publishableKey } = serviceSettings(event)
  return Boolean(url && secretKey && publishableKey)
}

export function database(event: H3Event) {
  const { url, secretKey } = serviceSettings(event)
  if (!url || !secretKey) {
    throw createError({ statusCode: 503, message: copy.availability.registryOffline })
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export function sessionClient(event: H3Event) {
  const { url, publishableKey } = serviceSettings(event)
  if (!authenticationEnabled(event)) {
    throw createError({ statusCode: 503, message: copy.account.offline })
  }
  return createServerClient(url, publishableKey, {
    cookieOptions: {
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: getRequestURL(event).protocol === 'https:',
    },
    cookies: {
      getAll: () => Object.entries(parseCookies(event)).map(([name, value]) => ({ name, value })),
      setAll(cookies, headers) {
        for (const [name, value] of Object.entries(headers ?? {})) {
          setResponseHeader(event, name, value)
        }
        setResponseHeader(event, 'Cache-Control', 'private, no-store')
        for (const { name, value, options } of cookies) setCookie(event, name, value, options)
      },
    },
  })
}

export async function currentUser(event: H3Event) {
  if (!authenticationEnabled(event)) return null
  const { data, error } = await sessionClient(event).auth.getUser()
  if (error || !data.user) return null
  return { id: data.user.id, email: data.user.email }
}

export async function requireUser(event: H3Event) {
  const user = await currentUser(event)
  if (!user) throw createError({ statusCode: 401, message: 'Zaloguj się, aby kontynuować.' })
  return user
}

export async function isModerator(event: H3Event, id: string) {
  if (!databaseEnabled(event)) return false
  const { data, error } = await database(event).from('moderators').select('user_id').eq('user_id', id).maybeSingle()
  assertDatabase(error)
  return Boolean(data)
}
