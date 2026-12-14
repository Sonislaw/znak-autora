import { z } from 'zod'
import { FORM_SCHEMA_VERSION, PROFILE_VERSION, profileIds, profiles } from './profiles'
import type { ProfileId, WorkProfile } from './profiles'
import {
  PERSONALIZED_PROFILE_VERSION, boundaryModes, boundaryRequired, boundaryValue, fieldsForVariant,
  media, mediumIds, mediumSchema, selectedSubsetPart, selectedVariant, subjectLabel, subjectSchema, variantKey, variantParts,
} from './personalizacja'
import type { MediumId, SubjectSettings, Variant } from './personalizacja'
import { RULES_VERSION, evaluateProcess, normalizeLine, signature, taskIds } from './zasady'
import type { Answers, Qualification, TaskId, Work } from './zasady'
import copy from './teksty-pl.json' with { type: 'json' }

export const rowStates = ['included', 'excluded', 'absent'] as const
export type RowState = typeof rowStates[number]
export const unknownTask = 'unknown' as const
export const otherTask = 'other' as const
const taskChoice = z.enum([...taskIds, otherTask, unknownTask], { error: 'Wybierz czynność z listy.' })
const response = z.enum(['yes', 'no', 'unknown'], { error: 'Wybierz Tak, Nie lub Nie wiem.' })
export type Response = z.infer<typeof response>
export type TaskChoice = z.infer<typeof taskChoice>
const choice = z.enum(profileIds, { error: 'Wybierz rodzaj pracy.' })
const partId = z.string().regex(/^(?:[a-z][a-zA-Z0-9]*|custom-[a-z0-9-]{1,48})$/u, 'Sprawdź identyfikator części.')
export const isCustomPart = (id: string) => id.startsWith('custom-')

export { normalizeLine }

function line(limit: number, required = 'Uzupełnij to pole.') {
  return z.string().transform(normalizeLine)
    .pipe(z.string().min(1, required).max(limit, `Użyj najwyżej ${limit} znaków.`))
}

function validIsbn(value: string) {
  const digits = value.replace(/[\s\u2010\u2011-]/gu, '').toUpperCase()
  if (/^\d{9}[\dX]$/u.test(digits)) {
    return [...digits].reduce((sum, digit, index) => sum + (10 - index) * (digit === 'X' ? 10 : Number(digit)), 0) % 11 === 0
  }
  return /^(?:978|979)\d{10}$/u.test(digits)
    && [...digits].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0) % 10 === 0
}

function validPublicUrl(value: string) {
  if (!/^https:\/\/[^/\\\s]/iu.test(value) || /[?#\\\s]/u.test(value)) return false
  const url = URL.parse(value)
  return Boolean(url?.hostname && !url.username && !url.password && !/^https:\/\/[^/]*@/iu.test(value))
}

const dataInput = z.strictObject({
  kind: choice,
  name: line(54, copy.validation.name),
  title: line(80, copy.validation.title),
  version: line(32, copy.validation.version),
  details: z.record(z.string().max(40), z.string().transform(normalizeLine)),
  showDetails: z.array(z.string().max(40)).max(8),
})

type DataInput = z.output<typeof dataInput>

export function publishableDetail(kind: ProfileId, id: string, personalized: boolean) {
  return !personalized || kind !== 'code' || (id !== 'module' && id !== 'revision')
}

function validateDetails(data: DataInput, context: z.RefinementCtx, personalized = false) {
  const active = fieldsForVariant(data.kind, data.details, personalized)
  const issue = (key: string, message: string, root = 'details') => {
    context.addIssue({ code: 'custom', path: [root, key], message })
  }

  for (const key of Object.keys(data.details)) {
    if (!active.some(field => field.id === key)) issue(key, 'To pole jest niedostępne dla wybranych danych pracy.')
  }
  for (const field of active) {
    const value = data.details[field.id]
    if (!value) {
      if (field.required || Object.hasOwn(data.details, field.id)) issue(field.id, 'Uzupełnij to pole.')
      continue
    }
    if (field.type === 'select') {
      if (!field.options.some(option => option.id === value)) issue(field.id, 'Wybierz jedną z dostępnych opcji.')
      continue
    }
    if (field.type === 'isbn' && (value.length > field.limit || !validIsbn(value))) {
      issue(field.id, 'Sprawdź numer ISBN lub pozostaw to pole puste.')
    } else if (field.type === 'publicUrl' && (value.length > field.limit || !validPublicUrl(value))) {
      issue(field.id, 'Podaj publiczny adres repozytorium bez tokenów i prywatnych danych.')
    } else if (value.length > field.limit) {
      issue(field.id, `Użyj najwyżej ${field.limit} znaków.`)
    }
  }
  const seen = new Set<string>()
  for (const key of data.showDetails) {
    if (!active.some(field => field.id === key) || !data.details[key] || seen.has(key)
      || !publishableDetail(data.kind, key, personalized)) {
      issue(key, 'Wybierz wypełniony i widoczny szczegół do publikacji.', 'showDetails')
    }
    seen.add(key)
  }
}

function orderDetails(data: DataInput, personalized = false): DataInput {
  const fields = fieldsForVariant(data.kind, data.details, personalized)
  return {
    ...data,
    details: Object.fromEntries(fields.flatMap(field => {
      const value = data.details[field.id]
      return value ? [[field.id, value]] : []
    })),
    showDetails: fields.filter(field => data.showDetails.includes(field.id)).map(field => field.id),
  }
}

export const formDataSchema = dataInput.superRefine((data, ctx) => validateDetails(data, ctx)).transform(data => orderDetails(data))
export const personalizedDataSchema = dataInput.superRefine((data, ctx) => validateDetails(data, ctx, true))
  .transform(data => orderDetails(data, true))

const rowSchema = z.strictObject({
  id: partId,
  state: z.enum(rowStates, { error: 'Określ, czy ta część występuje i czy ją podpisujesz.' }),
  qualifier: line(80).optional(),
  label: line(60, 'Podaj nazwę części.').optional(),
  context: partId.optional(),
  media: z.array(mediumSchema).max(mediumIds.length).optional(),
})

export type ScopeRow = z.output<typeof rowSchema>
export type DraftRow = Omit<ScopeRow, 'state'> & { state: RowState | '' }

const scopeInput = z.strictObject({
  kind: choice,
  extent: z.enum(['all', 'part'], { error: 'Wybierz całą pracę lub wskaż jej części.' }),
  rows: z.array(rowSchema),
  grouping: z.enum(['same', 'each'], { error: 'Wybierz, jak chcesz opisać proces.' }),
})

type ScopeInput = z.output<typeof scopeInput>
type PersonalizedScope = ScopeInput & { details?: Record<string, string>, subject?: SubjectSettings, title?: string, version?: string }
const keyOf = (label: string) => normalizeLine(label).toLocaleLowerCase('pl-PL')

export function partLabel(part: { label: string, qualifier?: string }) {
  return part.qualifier ? `${part.label} (${part.qualifier})` : part.label
}

function scopeParts(scope: PersonalizedScope) {
  const variant = scope.subject && scope.details ? selectedVariant(scope.kind, scope.details) : undefined
  return variantParts(scope.kind, variant, scope.subject?.includeSource)
}

function validateScope(scope: PersonalizedScope, context: z.RefinementCtx) {
  const { rows, extent, grouping } = scope
  const { primary, extras } = scopeParts(scope)
  const variant = scope.subject && scope.details ? selectedVariant(scope.kind, scope.details) : undefined
  const parts = [...primary, ...extras]
  const issue = (path: (string | number)[], message: string) => context.addIssue({ code: 'custom', path, message })
  const included = rows.filter(row => row.state === 'included')
  const excluded = rows.filter(row => row.state === 'excluded')
  if (extent === 'all' && !rows.length) {
    if (grouping !== 'same') issue(['grouping'], 'Opisz całą pracę razem lub rozpisz jej części.')
    return
  }
  if (!included.length) issue(['rows'], 'Wskaż przynajmniej jedną część objętą deklaracją.')
  if (extent === 'part' && !excluded.length) {
    issue(['rows'], 'Wskaż przynajmniej jedną część poza deklaracją lub podpisz całą pracę.')
  }
  if (extent === 'all' && excluded.length) issue(['rows'], 'Dla całości wskaż części objęte lub nieobecne.')
  if (included.length < 2 && grouping === 'each') issue(['grouping'], 'Wybierz wspólny opis procesu.')

  const standardParts = new Map(parts.map(part => [part.id, part.label]))
  const reservedNames = new Set(parts.map(part => keyOf(part.label)))
  const seenIds = new Set<string>()
  const seenLabels = new Set<string>()
  rows.forEach((row, index) => {
    const field = (name: keyof ScopeRow) => ['rows', index, name]
    const custom = isCustomPart(row.id)
    if (seenIds.has(row.id)) issue(field('id'), 'Każdy wiersz musi mieć odrębny identyfikator.')
    seenIds.add(row.id)
    const label = custom ? row.label : standardParts.get(row.id)
    if (custom) {
      if (!row.label) issue(field('label'), 'Podaj nazwę części.')
      if (row.label && reservedNames.has(keyOf(row.label))) {
        issue(field('label'), 'Ta nazwa jest już na liście. Użyj wiersza standardowego.')
      }
      if (row.state === 'absent') issue(field('state'), 'Usuń własną część, jeśli nie występuje.')
      if (row.context && !standardParts.has(row.context)) issue(field('context'), 'Wybierz kontekst z listy części.')
      if (row.state !== 'included' && row.context) issue(field('context'), 'Kontekst pytań dotyczy części objętych deklaracją.')
    } else {
      if (!label) issue(field('id'), 'Tej części nie ma na liście dla wybranego rodzaju pracy.')
      if (row.label || row.context) issue(field('id'), 'Skorzystaj z nazwy części z listy.')
    }
    if (row.state === 'absent' && row.qualifier) issue(field('qualifier'), 'Doprecyzuj tylko istniejącą część.')
    if (row.media && (!scope.subject || row.state !== 'included' || new Set(row.media).size !== row.media.length)) {
      issue(field('media'), 'Wybierz różne media dla części objętej deklaracją.')
    }
    if (!label || row.state === 'absent') return
    const key = keyOf(partLabel({ label, qualifier: row.qualifier }))
    if (seenLabels.has(key)) issue(field(custom ? 'label' : 'qualifier'), `Część „${label}” występuje więcej niż raz.`)
    seenLabels.add(key)
  })
  if (primary.some(part => !seenIds.has(part.id))) issue(['rows'], 'Rozstrzygnij wszystkie pokazane pozycje.')
  if (scope.subject?.includeSource && rows.some(row => row.id === 'source' && row.state === 'absent')) {
    issue(['rows'], 'Ustal, czy materiał źródłowy obejmuje deklaracja, czy pozostaje poza nią.')
  }
  const selectedSubset = selectedSubsetPart(variant)
  const chosenSubset = rows.findIndex(row => row.id === selectedSubset && row.state === 'included')
  if (chosenSubset >= 0 && !scope.subject?.narrower && !rows[chosenSubset]?.qualifier
    && rows.find(row => row.id === primary[1]?.id)?.state !== 'included') {
    issue(['rows', chosenSubset, 'qualifier'], 'Doprecyzuj wybrane elementy albo określ publiczne granice podzbioru.')
  }
}

function orderRows(scope: PersonalizedScope) {
  const byId = new Map(scope.rows.map(row => [row.id, row.media && scope.subject
    ? { ...row, media: mediumIds.filter(id => row.media?.includes(id)) } : row]))
  const { primary, extras } = scopeParts(scope)
  return {
    ...scope,
    rows: [
      ...[...primary, ...extras].flatMap(({ id }) => byId.get(id) ?? []),
      ...[...byId.values()].filter(row => isCustomPart(row.id)),
    ],
  }
}

export const formScopeSchema = scopeInput.superRefine(validateScope).transform(orderRows)

function validateSubject(work: DataInput & ScopeInput, subject: SubjectSettings, ctx: z.RefinementCtx) {
  const variant = selectedVariant(work.kind, work.details)
  const issue = (key: string, message: string) => ctx.addIssue({ code: 'custom', path: ['subject', key], message })
  if (subject.includeSource && work.kind !== 'subtitles') issue('includeSource', 'Wybór dotyczy materiału z napisami.')
  if (new Set(subject.extraMedia).size !== subject.extraMedia.length) {
    issue('extraMedia', 'Wybierz każde medium tylko raz.')
  }
  if (subject.extraMedia.length && (work.extent !== 'all' || work.rows.length)) {
    issue('extraMedia', 'W rozpisanym zakresie przypisz dodatkowe media do jego części.')
  }
  const required = boundaryRequired(variant, subject.narrower)
  if (!required) {
    if (subject.boundary) issue('boundary', 'Oznaczenie dotyczy wybranego obiektu lub podzbioru.')
    return
  }
  if (!subject.boundary) {
    issue('boundary', 'Podaj i potwierdź publiczne oznaczenie zakresu.')
    return
  }
  const result = boundaryValue(variant, subject.boundary, work.details.length)
  if (result.error) issue('boundary', result.error)
  else if (!subject.boundary.confirmed) issue('boundary', 'Potwierdź opis, który będzie widoczny na znaku.')
}

export const formWorkSchema = z.strictObject({
  schemaVersion: z.literal(FORM_SCHEMA_VERSION, { error: 'Formularz korzysta z nieobsługiwanej wersji zapisu. Odśwież stronę.' }),
  profileVersion: z.enum([PROFILE_VERSION, PERSONALIZED_PROFILE_VERSION], { error: 'Pytania pochodzą z nieobsługiwanej wersji formularza. Odśwież stronę.' }),
  rulesVersion: z.literal(RULES_VERSION, { error: 'Wybierz formularz zgodny z Zasadami 0.1. Odśwież stronę.' }),
  ...dataInput.shape,
  ...scopeInput.shape,
  subject: subjectSchema.optional(),
}).superRefine((work, context) => {
  const personalized = work.profileVersion === PERSONALIZED_PROFILE_VERSION
  validateDetails(work, context, personalized)
  if (personalized && work.subject) validateSubject(work, work.subject, context)
  else if (personalized || work.subject || selectedVariant(work.kind, work.details)?.anchor === 'fragment') {
    context.addIssue({ code: 'custom', path: ['subject'], message: 'Potwierdź przedmiot i granice deklaracji w aktualnej wersji formularza.' })
  }
  validateScope(work, context)
}).transform((work) => {
  const { details, showDetails } = orderDetails(work, Boolean(work.subject))
  const subject = work.subject
  const selection = subject ? {
    ...subject,
    extraMedia: mediumIds.filter(id => subject.extraMedia.includes(id)),
    ...(subject.boundary ? {
      boundary: {
        ...subject.boundary,
        value: subject.boundary.mode === 'time'
          ? boundaryValue(selectedVariant(work.kind, details), subject.boundary, details.length).value ?? subject.boundary.value
          : subject.boundary.value,
      },
    } : {}),
  } : undefined
  return { ...work, details, showDetails, rows: orderRows(work).rows, ...(selection ? { subject: selection } : {}) }
})

export type FormWork = z.output<typeof formWorkSchema>

export function labelForRow(profile: WorkProfile, row: DraftRow) {
  return row.label ?? profile.parts.find(part => part.id === row.id)?.label ?? ''
}

export function scopeWarning(profile: WorkProfile, rows: DraftRow[]) {
  const names = new Set([...profile.parts, ...rows].flatMap(part => part.label ? [keyOf(part.label)] : []))
  for (const row of rows) {
    if (!isCustomPart(row.id) || !row.label) continue
    const words = keyOf(row.label).split(/ (?:i|oraz) /u)
    if (words.length > 1 && words.some(word => names.has(word))) return row.label
  }
}

export function exampleRows(profile: WorkProfile): DraftRow[] {
  const { included, excluded } = profile.example
  return profile.parts.map(({ id }) => ({
    id,
    state: included.includes(id) ? 'included' : excluded.includes(id) ? 'excluded' : 'absent',
  }))
}

export interface ProcessGroup {
  id: string
  parts: { id: string, label: string }[]
  checks: { id: string, label: string, help?: string }[]
  noContext: boolean
  subject?: string
  priority?: TaskId[]
  known?: string
  use?: string
  automation?: string
}

const automationByMedium: Partial<Record<MediumId, string>> = {
  photo: 'Sprawdź funkcje działające w aparacie, telefonie i edytorze, także podczas automatycznej obróbki.',
  sound: 'Sprawdź funkcje automatyczne podczas nagrania, edycji i obróbki dźwięku.',
  words: 'Sprawdź funkcje zapisu, skracania i przekładu wypowiedzi w użytym narzędziu.',
  timing: 'Ustal, w jaki sposób narzędzie wyznaczyło czasy i dopasowało kwestie.',
  video: 'Uwzględnij wstawki, narzędzia do montażu i automatyczne zmiany obrazu.',
  code: 'Uwzględnij asystentów w edytorze, poprawki i uzupełnianie kodu.',
  text: 'Sprawdź funkcje korekty, dyktowania i przeredagowywania w użytym edytorze.',
}

function mediaOfGroup(scope: PersonalizedScope, variant: Variant | undefined, rows: ScopeRow[]) {
  const { primary, extras } = scopeParts(scope)
  const parts = new Map([...primary, ...extras].map(part => [part.id, part]))
  const inferred: MediumId[] = []
  if (!rows.length) {
    if (variant?.primaryParts[0]) inferred.push(variant.primaryParts[0].medium)
    if (['book.mixed', 'podcast.video'].includes(variantKey(variant))) inferred.push('sound')
    if (scope.subject?.includeSource) inferred.push('video', 'sound')
    inferred.push(...scope.subject?.extraMedia ?? [])
  }
  for (const row of rows) {
    const medium = parts.get(row.context ?? row.id)?.medium
    if (medium && (medium !== 'general' || !row.media?.length)) inferred.push(medium)
    if (row.id === 'source' && scope.kind === 'subtitles') inferred.push('sound')
    if (!medium && !row.media?.length) inferred.push('general')
    inferred.push(...row.media ?? [])
  }
  return [...new Set(inferred)]
}

export function processGroups(scope: PersonalizedScope): ProcessGroup[] {
  const profile = profiles[scope.kind]
  const variant = scope.subject && scope.details ? selectedVariant(scope.kind, scope.details) : undefined
  const { primary, extras } = scopeParts(scope)
  const labels = new Map([...primary, ...extras].map(part => [part.id, part.label]))
  const subject = scope.subject && scope.details && scope.title && scope.version
    ? subjectLabel({ ...scope, details: scope.details, title: scope.title, version: scope.version }, scope.subject)
    : undefined
  const included = scope.rows.filter(row => row.state === 'included')
  const group = (id: string, rows: ScopeRow[]): ProcessGroup => {
    const mediaIds = scope.subject ? mediaOfGroup(scope, variant, rows) : []
    const noContext = mediaIds.includes('general') || rows.some(row => isCustomPart(row.id) && !row.context && !row.media?.length)
    const contexts = new Set(rows.map(row => row.context ?? row.id))
    const broad = id === 'all' || noContext
    const legacy = profile.checks
      .filter(check => broad || check.parts === '*' || check.parts.some(part => contexts.has(part)))
      .map(check => {
        const labels = broad ? [] : check.variants?.filter(variant => variant.parts.some(part => contexts.has(part)))
          .map(variant => variant.label)
        const label = labels?.length ? [...new Set(labels)].join(' ') : check.label
        return { id: check.id, label }
      })
    const first = variant?.primaryParts[0]
    const includesFirst = !rows.length || Boolean(first && rows.some(row => row.id === first.id))
    const knownMedia = mediaIds.filter(id => id !== 'general')
    const prompts = knownMedia.map((medium) => ({
      id: `media-${medium}`,
      label: first?.medium === medium && includesFirst ? variant!.questionForFirstPart : media[medium].question,
      help: media[medium].hint,
    }))
    const contextual = [
      { id: 'ideas', label: 'Czy AI podsuwała pomysły lub proponowała rozwiązania twórcze dla tego, co podpisujesz, również odrzucone?' },
      ...prompts,
      ...legacy.filter(check => check.id === 'fix' && knownMedia.includes('code')),
    ]
    // Unknown composition keeps the full profile. Known variant parts use the media that the author included.
    const checks = variant && !noContext ? contextual : [
      ...legacy,
      ...(variant && first?.medium === 'general' && includesFirst
        ? [{ id: 'media-general', label: variant.questionForFirstPart, help: media.general.hint }] : []),
      ...prompts.filter(prompt => scope.subject?.extraMedia.some(medium => prompt.id === `media-${medium}`)
        || rows.some(row => row.media?.some(medium => prompt.id === `media-${medium}`))),
    ]
    const singlePhoto = variantKey(variant) === 'photo.single' && mediaIds.length === 1 && mediaIds[0] === 'photo'
    const automation = [...new Set(knownMedia.flatMap(id => automationByMedium[id] ?? []))].join(' ')
    return {
      id, noContext, checks: [...new Map(checks.map(check => [check.label, check])).values()],
      parts: rows.map(row => ({ id: row.id, label: partLabel({ label: row.label ?? labels.get(row.id) ?? '', qualifier: row.qualifier }) })),
      ...(subject ? { subject: subject.label } : {}),
      ...(mediaIds.length ? { priority: [...new Set(mediaIds.flatMap(id => media[id].first))] } : {}),
      ...(automation ? { automation } : {}),
      ...(singlePhoto ? {
        known: 'Czy wiesz, jak powstało to zdjęcie, od pomysłu na kadr po ostatnią obróbkę?',
        use: 'Czy przy tworzeniu lub obróbce tego zdjęcia ktokolwiek korzystał z AI?',
      } : {}),
    }
  }
  if (!included.length) return [group('all', [])]
  if (scope.grouping === 'each' || included.length === 1) return included.map(row => group(row.id, [row]))
  return [group('shared', included)]
}

export const groupAnswerSchema = z.strictObject({
  known: response.optional(),
  use: response.optional(),
  checks: z.record(z.string().regex(/^[a-z][a-zA-Z0-9-]{0,40}$/u), response).optional(),
  rest: response.optional(),
  tasks: z.array(taskChoice).max(10).optional(),
  effect: response.optional(),
})
export type GroupAnswer = z.infer<typeof groupAnswerSchema>
export const groupAnswersSchema = z.record(partId, groupAnswerSchema)
export type GroupAnswers = z.infer<typeof groupAnswersSchema>

export function processBranch(group: ProcessGroup, answer: GroupAnswer) {
  const use = answer.known === 'yes'
  const checks = use && answer.use === 'yes'
  const stop = group.checks.findIndex(check => {
    const value = answer.checks?.[check.id]
    return value === 'yes' || value === 'unknown'
  })
  const questions = checks ? group.checks.slice(0, stop < 0 ? undefined : stop + 1) : []
  const rest = checks && group.checks.every(check => answer.checks?.[check.id] === 'no')
  const tasks = rest && answer.rest === 'no'
  const selected = answer.tasks ?? []
  const effect = tasks && selected.length > 0 && selected.every(task => task !== otherTask && task !== unknownTask)
  return { use, checks, questions, rest, tasks, effect }
}

export function evaluateGroup(group: ProcessGroup, answer: GroupAnswer): Qualification {
  const checks = [...group.checks.map(check => answer.checks?.[check.id]), answer.rest]
  const creative = checks.includes('yes') ? 'yes' : checks.includes('unknown') ? 'unknown'
    : checks.every(value => value === 'no') ? 'no' : ''
  const legacy: Answers = {
    known: answer.known ?? '', use: answer.use ?? '', creative,
    tasks: answer.tasks ?? [], effect: answer.effect ?? '',
  }
  return evaluateProcess(legacy)
}

export function missingAnswer(group: ProcessGroup, answer: GroupAnswer) {
  if (!answer.known) return 'known'
  if (!answer.use) return 'use'
  const missing = group.checks.find(check => !answer.checks?.[check.id])
  if (missing) return `checks.${missing.id}`
  if (!answer.rest) return 'rest'
  if (!answer.tasks?.length) return 'tasks'
  return 'effect'
}

export function validateGroupAnswers(groups: ProcessGroup[], answers: GroupAnswers, context: z.RefinementCtx) {
  const issue = (path: string[], message: string) => context.addIssue({ code: 'custom', path: ['answers', ...path], message })
  for (const key of Object.keys(answers)) {
    if (!groups.some(group => group.id === key)) issue([key], 'Odpowiedzi dotyczą grupy spoza deklaracji.')
  }
  for (const group of groups) {
    const answer = answers[group.id]
    if (!answer) {
      issue([group.id], 'Uzupełnij odpowiedzi dla tej części.')
      continue
    }
    const branch = processBranch(group, answer)
    for (const key of ['use', 'checks', 'rest', 'tasks', 'effect'] as const) {
      if (!branch[key] && Object.hasOwn(answer, key)) {
        issue([group.id, key], 'To pytanie nie dotyczy aktualnej gałęzi formularza.')
      }
    }
    for (const key of Object.keys(answer.checks ?? {})) {
      if (!branch.questions.some(question => question.id === key)) {
        issue([group.id, 'checks', key], 'To pytanie nie dotyczy tej części lub odpowiedzi.')
      }
    }
    if (answer.tasks && new Set(answer.tasks).size !== answer.tasks.length) {
      issue([group.id, 'tasks'], 'Wybierz każdą czynność tylko raz.')
    }
    if (!evaluateGroup(group, answer)) {
      issue([group.id, ...missingAnswer(group, answer).split('.')], 'Uzupełnij brakującą odpowiedź.')
    }
  }
}

export function evaluateScope(groups: ProcessGroup[], answers: GroupAnswers) {
  const results = groups.map(group => ({ group, decision: evaluateGroup(group, answers[group.id] ?? {}) }))
  const block = results.find(item => item.decision?.type === 'block')
  const wait = results.find(item => item.decision?.type === 'wait')
  const incomplete = results.find(item => !item.decision)
  const attention = block ?? wait ?? incomplete
  const tasks = taskIds.filter(task => results.some(({ decision }) => decision?.type === 'pass' && decision.tasks.includes(task)))
  const decision = attention ? attention.decision : { type: 'pass' as const, tasks, label: signature(tasks) }
  return { results, decision, attention }
}

const publicPart = z.strictObject({ id: partId, label: z.string(), qualifier: z.string().optional() })
const publicGroup = z.strictObject({
  parts: z.array(partId),
  tasks: z.array(z.enum(taskIds)),
  signature: z.string(),
})
export const publicScopeSchema = z.strictObject({
  schemaVersion: z.literal(FORM_SCHEMA_VERSION),
  profileVersion: z.string(),
  included: z.array(publicPart),
  excluded: z.array(publicPart),
  processes: z.array(publicGroup),
  details: z.array(z.strictObject({ label: z.string(), value: z.string(), id: z.string() })),
  subject: z.strictObject({
    label: z.string(),
    variant: z.string().optional(),
    marker: z.string().optional(),
    mode: z.enum(boundaryModes).optional(),
    outside: z.string().optional(),
    narrower: z.boolean().optional(),
  }).optional(),
})
export type PublicScope = z.infer<typeof publicScopeSchema>

export const joinParts = (parts: string[]) => new Intl.ListFormat('pl', { type: 'conjunction' }).format(parts)

export function publicScope(work: FormWork, { results }: ReturnType<typeof evaluateScope>): Work & { snapshot: PublicScope } {
  const profile = profiles[work.kind]
  const { primary, extras } = scopeParts(work)
  const labels = new Map([...primary, ...extras].map(part => [part.id, part.label]))
  const partsWith = (state: RowState) => work.rows.filter(row => row.state === state).map(row => ({
    id: row.id, label: row.label ?? labels.get(row.id) ?? '', ...(row.qualifier ? { qualifier: row.qualifier } : {}),
  }))
  const included = partsWith('included')
  const excluded = partsWith('excluded')
  const subject = work.subject ? subjectLabel(work, work.subject) : undefined
  const processes = results.flatMap(({ group, decision }) => decision?.type === 'pass' ? [{
    parts: group.parts.map(part => part.id), tasks: decision.tasks, signature: decision.label,
  }] : [])
  const details = fieldsForVariant(work.kind, work.details, Boolean(work.subject)).flatMap(field => {
    const value = work.details[field.id]
    if (!value || (!field.required && !work.showDetails.includes(field.id))) return []
    return [{ id: field.id, label: field.label, value: field.type === 'select'
      ? field.options.find(option => option.id === value)!.label : value }]
  })
  return {
    name: work.name, kind: profile.kind, title: work.title, version: work.version, extent: work.extent,
    // Keep a full plain-text summary for existing readers. The new views use the original rows.
    scope: work.extent === 'part' ? joinParts(included.map(partLabel)) : '',
    exclude: joinParts(excluded.map(partLabel)),
    snapshot: {
      schemaVersion: FORM_SCHEMA_VERSION, profileVersion: work.profileVersion, included, excluded, processes, details,
      ...(subject ? { subject } : {}),
    },
  }
}

export function publicExclusions(entry: Pick<Work, 'exclude'> & { snapshot?: PublicScope }) {
  if (!entry.snapshot) return entry.exclude ? [entry.exclude] : []
  const excluded = entry.snapshot.excluded.map(partLabel)
  const outside = entry.snapshot.subject?.outside
  return outside && !excluded.some(part => keyOf(part) === keyOf(outside)) ? [...excluded, outside] : excluded
}

export function publicScopeLabel(entry: Pick<Work, 'scope' | 'exclude'> & { snapshot?: PublicScope }) {
  return entry.snapshot?.subject?.label || entry.scope || copy.statement.whole
}

export function processSummaries(snapshot?: PublicScope) {
  if (!snapshot || snapshot.processes.length < 2) return []
  const names = new Map(snapshot.included.map(part => [part.id, partLabel(part)]))
  return snapshot.processes.map(process => ({
    label: joinParts(process.parts.flatMap(id => names.get(id) ?? [])),
    signature: process.signature,
  }))
}
