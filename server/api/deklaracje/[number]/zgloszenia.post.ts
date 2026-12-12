import { reportSchema } from '#shared/deklaracje'

export default defineEventHandler(async (event) => {
  if (!registryIsLive(event)) {
    throw createError({ statusCode: 404, message: 'Zgłoszenia są dostępne przy publicznych deklaracjach.' })
  }
  const number = readNumber(event)
  const { attempt, description, evidence } = await readInput(event, reportSchema)
  const config = useRuntimeConfig(event)
  const db = database(event)
  const secret = config.reportRateLimitSecret || config.supabaseSecretKey
  const ip = getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event) || 'local'
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const requester = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(ip)))
  const { data, error } = await db.rpc('submit_report', {
    p_attempt: attempt,
    p_number: number,
    p_requester: requester,
    p_description: description,
    p_evidence: evidence,
    p_is_demo: false,
  })
  assertDatabase(error)
  return { reference: data as string }
})
