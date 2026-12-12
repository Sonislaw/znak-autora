import type { H3Event } from 'h3'
import type { ServiceAvailability } from '#shared/dostepnosc'

async function signInAvailable(event: H3Event) {
  if (!authenticationEnabled(event)) return false
  const { url, publishableKey } = serviceSettings(event)
  try {
    const response = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: publishableKey },
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return false
    const settings = await response.json() as { external?: { email?: boolean } }
    return settings.external?.email === true
  } catch {
    return false
  }
}

async function registryAvailable(event: H3Event) {
  if (!databaseEnabled(event)) return false
  try {
    const { error } = await database(event).from('declarations').select('number', { head: true })
      .limit(1).abortSignal(AbortSignal.timeout(2500))
    return !error
  } catch {
    return false
  }
}

export async function serviceAvailability(event: H3Event): Promise<ServiceAvailability> {
  if (!registryIsLive(event)) {
    const examples = !databaseEnabled(event)
    const registry = examples || await registryAvailable(event)
    return { demo: true, examples, registry, publish: false, signIn: false }
  }
  const [signIn, registry] = await Promise.all([signInAvailable(event), registryAvailable(event)])
  let publish = false
  if (signIn && registry) {
    try {
      declarationUrl(event, 'ZA-0000-0000')
      publish = true
    } catch {
      // An unavailable public address still allows the local preview.
    }
  }
  return { demo: false, examples: false, registry, publish, signIn }
}
