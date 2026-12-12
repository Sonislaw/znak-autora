import { z } from 'zod'
import type { DeclarationStatus, Report, ReportAction } from '#shared/deklaracje'

interface ReportRow {
  id: string
  description: string
  evidence: string
  status: Report['status']
  reply_pending: boolean
  decided_by: string | null
  created_at: string
  declarations: { number: string, title: string, status: DeclarationStatus, owner_id: string | null }
}

interface EventRow {
  report_id: string
  action: ReportAction
  reason: string
  created_at: string
}

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  view: z.enum(['owner', 'moderator']).default('owner'),
})

function actionsFor(report: ReportRow, actor: string, moderator: boolean): ReportAction[] {
  if (!moderator) {
    if (report.status === 'review' && report.reply_pending) return ['reply']
    if (report.status === 'resolved' && report.decided_by) return ['appeal']
    return []
  }
  if (report.declarations.owner_id === actor) return []
  if (report.status === 'appealed') return report.decided_by === actor ? [] : ['uphold', 'reverse']
  if (!['submitted', 'review'].includes(report.status)) return []

  const allowed: ReportAction[] = ['request_reply', 'dismiss', 'request_correction']
  if (report.declarations.status === 'active') allowed.push('suspend')
  if (['active', 'suspended'].includes(report.declarations.status)) allowed.push('withdraw')
  return allowed
}

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const { page, view } = parseInput(querySchema, getQuery(event))
  const moderator = view === 'moderator'
  if (moderator && !await isModerator(event, user.id)) {
    throw createError({ statusCode: 403, message: 'Ta kolejka jest dostępna dla moderatorów.' })
  }
  const pageSize = 15
  const first = (page - 1) * pageSize
  const db = database(event)
  let query = db.from('reports').select(
    'id,description,evidence,status,reply_pending,decided_by,created_at,declarations!inner(number,title,status,owner_id,is_demo)',
    { count: 'exact' },
  ).eq('declarations.is_demo', !registryIsLive(event)).order('created_at', { ascending: false })
    .order('id', { ascending: false }).range(first, first + pageSize - 1)

  if (!moderator) query = query.eq('owner_visible', true).eq('declarations.owner_id', user.id)
  const { data, error, count } = await query
  assertDatabase(error)
  const rows = (data ?? []) as unknown as ReportRow[]
  if (!rows.length) return { reports: [], total: count ?? 0, pageSize }

  const history = await db.from('report_events').select('report_id,action,reason,created_at')
    .in('report_id', rows.map(row => row.id)).order('id', { ascending: true })
  assertDatabase(history.error)
  const events = (history.data ?? []) as EventRow[]
  const reports: Report[] = rows.map(row => ({
    id: row.id,
    number: row.declarations.number,
    title: row.declarations.title,
    entryStatus: row.declarations.status,
    description: row.description,
    evidence: row.evidence,
    status: row.status,
    createdAt: row.created_at,
    actions: actionsFor(row, user.id, moderator),
    events: events.filter(entry => entry.report_id === row.id)
      .map(({ action, reason, created_at }) => ({ action, reason, createdAt: created_at })),
  }))
  return { reports, total: count ?? 0, pageSize }
})
