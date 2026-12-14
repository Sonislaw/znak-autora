import { z } from 'zod'
import { normalizeRegistrySearch, numberSchema } from '#shared/deklaracje'
import { demoRegistryDeclarations } from '#shared/przyklady'
import { normalizeSearch, scopeText, workKinds } from '#shared/zasady'
import type { DeclarationRow } from '../utils/registry'

const querySchema = z.object({
  q: z.string().max(120).default(''),
  kind: z.union([z.literal(''), z.enum(workKinds)]).default(''),
  ai: z.enum(['', 'none', 'help']).default(''),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

const pageSize = 12

export default defineEventHandler(async (event) => {
  const input = parseInput(querySchema, getQuery(event))
  const term = normalizeRegistrySearch(input.q)
  const number = numberSchema.safeParse(term.toUpperCase()).data
  const start = (input.page - 1) * pageSize
  const isDemo = !registryIsLive(event)
  if (isDemo && !databaseEnabled(event)) {
    const results = demoRegistryDeclarations.filter((entry) => {
      const searchable = normalizeSearch([
        entry.name, entry.title, entry.kind, entry.version, scopeText(entry), entry.signature, entry.number,
      ].join(' '))
      return (!input.kind || entry.kind === input.kind)
        && (!input.ai || input.ai === (entry.tasks.length ? 'help' : 'none'))
        && (number ? entry.number === number : searchable.includes(term))
    })
    const entries = results.slice(start, start + pageSize)
      .map(entry => ({ ...entry, url: declarationUrl(event, entry.number) }))
    return { entries, total: results.length, pageSize, demo: true }
  }

  let query = database(event).from('declarations').select(registryColumns, { count: 'exact' })
    .eq('is_demo', isDemo)
    .order('issued_at', { ascending: false }).order('id', { ascending: false })
    .range(start, start + pageSize - 1)
  if (input.kind) query = query.eq('kind', input.kind)
  if (input.ai === 'none') query = query.eq('signature', 'Bez użycia AI')
  if (input.ai === 'help') query = query.neq('signature', 'Bez użycia AI')
  if (number) {
    query = query.eq('number', number)
  } else if (term) {
    const literal = term.replace(/[\\%_*]/g, '\\$&')
    query = query.like('search_text', `%${literal}%`)
  }
  const { data, count, error } = await query
  assertDatabase(error)
  return {
    entries: ((data ?? []) as DeclarationRow[]).map(row => publicDeclaration(event, row)),
    total: count ?? 0,
    pageSize,
    demo: isDemo,
  }
})
