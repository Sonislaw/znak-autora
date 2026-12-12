import { z } from 'zod'
import { answersSchema, RULES_VERSION, STATEMENT_VERSION, shortText, workSchema } from './zasady'
import type { TaskId, Work } from './zasady'
import copy from './teksty-pl.json' with { type: 'json' }

export const statuses = {
  active: copy.entry.active,
  suspended: copy.entry.suspended,
  withdrawn: copy.entry.withdrawn,
  superseded: 'Zastąpiony',
} as const

export type DeclarationStatus = keyof typeof statuses

export interface Declaration extends Work {
  number: string
  tasks: TaskId[]
  signature: string
  statement: string
  confirmation: string
  rulesVersion: string
  issuedAt: string
  status: DeclarationStatus
  replacement: string | null
  demo: boolean
  url?: string
}

export interface DeclarationEvent {
  status: DeclarationStatus
  reason: string
  createdAt: string
}

export const numberSchema = z.string().regex(/^ZA-\d{4}-\d{4,15}$/, 'Podaj poprawny numer deklaracji.')

export const issueSchema = z.strictObject({
  work: workSchema,
  answers: answersSchema,
  confirmed: z.literal(true, { error: 'Potwierdź treść oświadczenia.' }),
  attempt: z.uuid(),
  statementVersion: z.literal(STATEMENT_VERSION).optional(),
  replaces: numberSchema.optional(),
})

export const reasonSchema = z.strictObject({ reason: shortText(800, 'Podaj uzasadnienie.') })

export const reportSchema = z.strictObject({
  attempt: z.uuid(),
  description: shortText(2000, 'Opisz zauważoną rozbieżność.'),
  evidence: shortText(1000, 'Podaj link lub opisz materiał na poparcie zgłoszenia.'),
})

export const reportActions = {
  request_reply: 'Poproś o wyjaśnienie',
  suspend: 'Zawieś wpis',
  withdraw: 'Wycofaj wpis',
  dismiss: 'Zamknij zgłoszenie',
  request_correction: 'Poproś o korektę',
  uphold: 'Podtrzymaj decyzję',
  reverse: 'Uwzględnij odwołanie',
  reply: 'Wyślij wyjaśnienie',
  appeal: copy.report.appeal,
} as const

export const reportStates = {
  submitted: 'Przyjęte',
  review: 'W rozpatrzeniu',
  resolved: 'Rozstrzygnięte',
  appealed: 'W odwołaniu',
  closed: 'Zamknięte',
} as const

export type ReportAction = keyof typeof reportActions

export const reportActionSchema = reasonSchema.extend({
  attempt: z.uuid(),
  action: z.enum(Object.keys(reportActions) as ReportAction[]),
})

export interface Report {
  id: string
  number: string
  title: string
  entryStatus: DeclarationStatus
  description: string
  evidence: string
  status: keyof typeof reportStates
  createdAt: string
  actions: ReportAction[]
  events: { action: ReportAction, reason: string, createdAt: string }[]
}

export const emailSchema = z.strictObject({ email: z.email({ error: 'Podaj poprawny adres e-mail.' }).max(254) })
export const codeSchema = emailSchema.extend({
  code: z.string().regex(/^\d{6}$/, 'Podaj sześciocyfrowy kod z wiadomości.'),
})

export function formatDate(date: string) {
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(date))
}

export function declarationText(record: Declaration) {
  const text = copy.statement
  const lines = [
    'ZNAK AUTORA · OŚWIADCZENIE TWÓRCY',
    ...(record.demo ? ['Przykładowy wpis'] : []),
    `${copy.entry.id}: ${record.number}`,
    `Tytuł: ${record.title}`,
    `${text.by}: ${record.name}`,
    `Rodzaj i wersja: ${record.kind} · ${record.version}`,
    `${text.scope}: ${record.scope || text.whole}`,
    ...(record.scope ? [`${text.exclude}: ${record.exclude}`] : []),
    `Podpis na znaku: ${record.signature}`,
    `${copy.entry.published}: ${formatDate(record.issuedAt)} · Zasady ${record.rulesVersion || RULES_VERSION}`,
    ...(record.url ? [record.url] : []),
    '',
    record.demo ? text.exampleHeading : text.heading,
    record.statement,
    record.confirmation,
    '',
    copy.entry.trust,
  ]
  return lines.join('\n')
}
