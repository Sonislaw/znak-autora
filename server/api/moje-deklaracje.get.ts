import { z } from 'zod'
import type { DeclarationRow } from '../utils/registry'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const page = parseInput(z.coerce.number().int().min(1).max(10_000), getQuery(event).page ?? 1)
  const pageSize = 15
  const start = (page - 1) * pageSize
  const { data, count, error } = await database(event).from('declarations').select(registryColumns, { count: 'exact' })
    .eq('owner_id', user.id).eq('is_demo', !registryIsLive(event))
    .order('issued_at', { ascending: false }).order('id', { ascending: false })
    .range(start, start + pageSize - 1)
  assertDatabase(error)
  return { entries: ((data ?? []) as DeclarationRow[]).map(row => publicDeclaration(event, row)), total: count ?? 0, pageSize }
})
