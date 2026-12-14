import type { H3Event } from 'h3'
import { z } from 'zod'
import { numberSchema } from '#shared/deklaracje'

export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? 'Sprawdź dane formularza.',
      data: { issues: parsed.error.issues.map(({ path, message }) => ({ path, message })) },
    })
  }
  return parsed.data
}

export function bodyLimit(event: H3Event) {
  return /^\/api\/deklaracje\/?$/u.test(getRequestURL(event).pathname) ? 32_768 : 16_384
}

export async function readJson(event: H3Event) {
  const reader = getRequestWebStream(event)?.getReader()
  const decoder = new TextDecoder()
  const limit = bodyLimit(event)
  let bytes = 0
  let raw = ''
  while (reader) {
    const chunk = await reader.read()
    if (chunk.done) break
    bytes += chunk.value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      throw createError({ statusCode: 413, message: 'Dane formularza są za długie.' })
    }
    raw += decoder.decode(chunk.value, { stream: true })
  }
  try {
    return JSON.parse(raw + decoder.decode()) as unknown
  } catch {
    throw createError({ statusCode: 400, message: 'Sprawdź format danych formularza.' })
  }
}

export async function readInput<T>(event: H3Event, schema: z.ZodType<T>) {
  return parseInput(schema, await readJson(event))
}

export function readNumber(event: H3Event) {
  const result = numberSchema.safeParse(getRouterParam(event, 'number')?.toUpperCase())
  if (!result.success) throw createError({ statusCode: 404, message: 'Nie znaleziono deklaracji.' })
  return result.data
}

export function assertDatabase(error: { code?: string, message: string } | null) {
  if (!error) return
  const responses: Record<string, [number, string]> = {
    '42501': [403, 'Brak uprawnień do tej operacji.'],
    'P0002': [404, 'Nie znaleziono wpisu.'],
    '23505': [409, 'Ta próba została już zapisana z innymi danymi. Odśwież formularz.'],
    '55000': [409, 'Aktualny stan wpisu lub sprawy uniemożliwia tę operację.'],
    'PT429': [429, 'Limit zgłoszeń został osiągnięty. Spróbuj za godzinę.'],
  }
  if (error.message === 'independent_reviewer_required') {
    throw createError({ statusCode: 409, message: 'Odwołanie musi rozpatrzyć inny moderator.' })
  }
  const [statusCode, message] = responses[error.code ?? ''] ?? [502, 'Nie udało się połączyć z rejestrem. Spróbuj ponownie.']
  if (statusCode === 502) console.error('Supabase request failed', { code: error.code })
  throw createError({ statusCode, message })
}
