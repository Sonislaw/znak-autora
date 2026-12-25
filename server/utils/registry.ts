import type { H3Event } from 'h3'
import { z } from 'zod'
import { categories, methods, termsVersion } from '#shared/registry'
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

const emailSchema = z.string().trim().max(254).pipe(z.email())
export const declarationSchema = z.strictObject({
  author: z.string().trim().min(1).max(120),
  email: emailSchema,
  title: z.string().trim().min(1).max(180),
  category: z.enum(categories),
  description: z.string().trim().max(1000).default(''),
  link: webLink.default(''),
  method: z.enum(methods),
  consent: z.literal(true),
  termsAccepted: z.literal(true),
  termsVersion: z.literal(termsVersion),
})

export const searchSchema = z.object({
  q: z.string().trim().max(180).default(''),
  kategoria: z.union([z.enum(categories), z.literal('')]).default(''),
  strona: z.coerce.number().int().min(1).max(1000000).default(1),
})

export const codePattern = /^ZA-[A-F0-9]{12}$/

export async function registryRpc<T>(event: H3Event, name: 'za_search' | 'za_submit' | 'za_confirm' | 'za_open' | 'za_save' | 'za_delete' | 'za_discard', body: Record<string, unknown>) {
  const config = useRuntimeConfig(event)
  const { supabaseUrl, supabasePublishableKey } = config.public
  const apiKey = name === 'za_search' ? supabasePublishableKey : config.supabaseSecretKey
  if (!supabaseUrl || !apiKey) {
    throw createError({ statusCode: 503, statusMessage: 'Registry unavailable' })
  }
  try {
    return await $fetch<T>('/rest/v1/rpc/' + name, {
      baseURL: supabaseUrl,
      method: 'POST',
      headers: { apikey: apiKey },
      body: name === 'za_search' ? body : { p_input: body },
      timeout: 10000,
      retry: 0,
    })
  } catch (error) {
    const status = (error as { response?: Response }).response?.status
    if (status && [409, 410, 422, 429].includes(status)) {
      throw createError({ statusCode: status, statusMessage: 'Request rejected' })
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

// No user-provided title, free text or external URL enters a transactional email.
export async function sendRegistryMail(event: H3Event, email: string, code: string, edit: string, verify: string) {
  const config = useRuntimeConfig(event)
  const { siteUrl, supabaseUrl } = config.public
  const origin = new URL(siteUrl).origin
  const subject = 'Potwierdź publikację deklaracji'
  const intro = 'Potwierdź adres e-mail, aby opublikować deklarację. Link do publikacji działa przez 24 godziny.'
  const verifyLink = origin + '/potwierdz#activate.' + verify
  const editLink = origin + '/edycja#' + edit
  const action = 'Potwierdź i opublikuj'
  const editHelp = 'Zachowaj tę wiadomość. Po publikacji możesz wielokrotnie używać poniższego linku do edycji lub usunięcia wpisu. Adresu e-mail nie można zmienić.'
  const warning = 'Nie udostępniaj tej wiadomości. Każdy, kto ma prywatny link, może zmienić lub usunąć wpis. Jeśli to nie Twoje zgłoszenie, zignoruj wiadomość.'
  const editLabel = 'Edytuj deklarację'
  const text = ['Znak Autora · ' + code, intro, action + '\n' + verifyLink,
    editHelp, editLabel + '\n' + editLink, warning].join('\n\n')
  const button = (href: string, label: string) => '<a data-no-track="1" href="' + href
    + '" style="display:inline-block;background:#064738;color:white;border-radius:28px;padding:12px 22px;text-decoration:none">' + label + '</a>'
  const html = '<div lang="pl" style="background:#fbf7eb;color:#1d4037;padding:26px;font:16px/1.6 Arial,sans-serif;max-width:560px;margin:auto">'
    + '<h1 style="font:600 32px Georgia,serif;color:#064738">Znak Autora</h1><p>' + code + '</p>'
    + '<p>' + intro + '</p>' + button(verifyLink, action)
    + '<p>' + editHelp + '</p>' + button(editLink, editLabel) + '<p><small>' + warning + '</small></p></div>'
  try {
    const result = await $fetch<{ sent: boolean }>('/functions/v1/registry-mail', {
      baseURL: supabaseUrl, method: 'POST', headers: { apikey: config.supabaseSecretKey },
      body: { email, subject: 'Znak Autora · ' + subject, text, html, reference: tokenDigest(edit) },
      timeout: 15000, retry: 0, redirect: 'manual',
    })
    if (!result?.sent) throw new Error('Rejected')
  } catch (error) {
    const status = (error as { response?: Response }).response?.status
    console.error('Registry delivery failed', status ?? 'transport error')
    await registryRpc(event, 'za_discard', { digest: tokenDigest(verify) }).catch(() => undefined)
    throw createError({ statusCode: 503, statusMessage: 'Mail unavailable' })
  }
}
