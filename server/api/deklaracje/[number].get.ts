import type { DeclarationEvent } from '#shared/deklaracje'
import { demoDeclarations } from '#shared/przyklady'
import type { DeclarationRow } from '../../utils/registry'

interface Snapshot {
  entry: DeclarationRow
  replacement: string | null
  events: { status: DeclarationEvent['status'], reason: string, created_at: string }[]
}

export default defineEventHandler(async (event) => {
  const number = readNumber(event)
  const isDemo = !registryIsLive(event)
  if (isDemo && !databaseEnabled(event)) {
    const example = demoDeclarations.find(item => item.number === number)
    if (example) return { entry: { ...example, url: declarationUrl(event, number) }, events: [], reportEnabled: false }
    throw createError({ statusCode: 404, message: 'Nie znaleziono deklaracji.' })
  }

  const { data, error } = await database(event).rpc('declaration_snapshot', { p_number: number, p_is_demo: isDemo })
  assertDatabase(error)
  const snapshot = data as Snapshot | null
  if (!snapshot) throw createError({ statusCode: 404, message: 'Nie znaleziono deklaracji.' })
  return {
    entry: publicDeclaration(event, snapshot.entry, snapshot.replacement),
    events: snapshot.events.map(({ status, reason, created_at }) => ({ status, reason, createdAt: created_at })),
    reportEnabled: !snapshot.entry.is_demo,
  }
})
