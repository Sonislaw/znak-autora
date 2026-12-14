import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { declarationText, formIssueSchema } from '../../shared/deklaracje'
import {
  evaluateGroup, evaluateScope, exampleRows, formDataSchema, formScopeSchema, formWorkSchema,
  groupAnswerSchema, normalizeLine, partLabel, processBranch, processGroups, processSummaries,
  publicScope, scopeWarning,
} from '../../shared/formularz'
import type { FormWork, GroupAnswer, ProcessGroup, ScopeRow } from '../../shared/formularz'
import { FORM_SCHEMA_VERSION, isVisibleField, PROFILE_VERSION, profileByKind, profileIds, profiles } from '../../shared/profiles'
import type { ProfileId } from '../../shared/profiles'
import { RULES_VERSION, signature, taskIds, workKinds } from '../../shared/zasady'
import type { TaskId } from '../../shared/zasady'

const noAI = { known: 'yes', use: 'no' } as const
const technical = (group: ProcessGroup, tasks: TaskId[]): GroupAnswer => ({
  known: 'yes', use: 'yes',
  checks: Object.fromEntries(group.checks.map(({ id }) => [id, 'no'])),
  rest: 'no', tasks, effect: 'yes',
})

function data(kind: ProfileId) {
  const { name, title, version, details } = profiles[kind].example
  return { kind, name, title, version, details, showDetails: [] }
}

function scope(kind: ProfileId, extent: 'all' | 'part' = 'all') {
  const rows = extent === 'part' ? exampleRows(profiles[kind]) : []
  return formScopeSchema.parse({ kind, extent, grouping: 'same', rows })
}

function work(kind: ProfileId, changes: Partial<FormWork> = {}) {
  return formWorkSchema.parse({
    schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PROFILE_VERSION, rulesVersion: RULES_VERSION,
    ...data(kind), ...scope(kind), ...changes,
  })
}

function partScope(kind: ProfileId, id: string) {
  return formScopeSchema.parse({
    kind, extent: 'all', grouping: 'same',
    rows: profiles[kind].parts.map(part => ({ id: part.id, state: part.id === id ? 'included' : 'absent' })),
  })
}

const publish = (form: unknown, answers: unknown) =>
  formIssueSchema.safeParse({ form, answers, attempt: randomUUID(), confirmed: true })

const examples: Record<ProfileId, {
  positive: string
  tasks: TaskId[]
  negative: string
  check: string
}> = {
  text: { positive: 'body', tasks: ['search'], negative: 'body', check: 'writing' },
  book: { positive: 'body', tasks: ['punctuation'], negative: 'body', check: 'concept' },
  illustration: { positive: 'art', tasks: ['mask'], negative: 'art', check: 'trace' },
  photo: { positive: 'image', tasks: ['noise'], negative: 'image', check: 'scene' },
  graphic: { positive: 'sign', tasks: ['mask'], negative: 'sign', check: 'concept' },
  music: { positive: 'mix', tasks: ['noise'], negative: 'voice', check: 'production' },
  podcast: { positive: 'captions', tasks: ['transcribe', 'punctuation'], negative: 'script', check: 'writing' },
  film: { positive: 'sound', tasks: ['noise'], negative: 'footage', check: 'visual' },
  subtitles: { positive: 'dialog', tasks: ['transcribe', 'punctuation'], negative: 'translation', check: 'language' },
  craft: { positive: 'object', tasks: [], negative: 'object', check: 'object' },
  design: { positive: 'model', tasks: ['search'], negative: 'idea', check: 'concept' },
  code: { positive: 'source', tasks: ['search'], negative: 'source', check: 'generation' },
  other: { positive: 'main', tasks: ['organize'], negative: 'main', check: 'generated' },
}

describe.each(profileIds)('Profil %s', (kind) => {
  const profile = profiles[kind]
  it('mapuje stary rodzaj i waliduje wszystkie pola warunkowe', () => {
    expect(profileByKind.get(profile.kind)).toBe(kind)
    expect(workKinds).toContain(profile.kind)
    expect(profile.title && profile.version && profile.examples).toBeTruthy()
    expect(profile.checks).toHaveLength(4)
    expect(new Set(profile.parts.map(part => part.id)).size).toBe(profile.parts.length)
    for (const field of profile.fields) {
      if (!field.when || field.type === 'select') continue
      const { when } = field
      const parent = profile.fields.find(item => item.id === when.field)
      const value = { ...data(kind).details, [field.id]: field.hint }
      expect(parent?.type === 'select' && parent.options.some(item => item.id === when.value)).toBe(true)
      expect(isVisibleField(field, value)).toBe(false)
      expect(formDataSchema.safeParse({ ...data(kind), details: value }).success).toBe(false)
      const shown = { ...value, [when.field]: when.value }
      expect(isVisibleField(field, shown)).toBe(true)
      expect(formDataSchema.safeParse({ ...data(kind), details: shown }).success).toBe(true)
      expect(formDataSchema.safeParse({ ...data(kind), details: { ...shown, [when.field]: 'invalid' } }).success).toBe(false)
    }
  })

  it('kwalifikuje całość po dwóch odpowiedziach oraz wykrywa nieznany proces', () => {
    const form = work(kind)
    const [group] = processGroups(form)
    expect(group?.id).toBe('all')
    expect(group?.checks).toHaveLength(4)
    expect(evaluateScope([group!], { all: noAI }).decision).toMatchObject({ type: 'pass', label: 'Bez użycia AI' })
    expect(publish(form, { all: noAI }).success).toBe(true)
    expect(evaluateGroup(group!, { known: 'unknown' })?.type).toBe('wait')
    expect(evaluateGroup(group!, { known: 'no' })?.type).toBe('wait')
    expect(evaluateGroup(group!, { known: 'yes', use: 'unknown' })?.type).toBe('wait')
    expect(evaluateGroup(group!, { known: 'yes' })).toBeNull()
    if (kind === 'other') {
      expect(formDataSchema.safeParse({ ...data(kind), details: {} }).success).toBe(false)
      expect(publicScope(form, evaluateScope([group!], { all: noAI })).snapshot.details)
        .toEqual([{ id: 'description', label: 'Jaki to rodzaj pracy?', value: 'instalacja dźwiękowa' }])
    }
  })

  it('zachowuje pełen zakres przykładu i dobiera pytania bez wyłączonych części', () => {
    const form = work(kind, scope(kind, 'part'))
    const [group] = processGroups(form)
    const evaluation = evaluateScope([group!], { [group!.id]: noAI })
    const view = publicScope(form, evaluation)
    expect(view.snapshot.included.map(row => row.id).sort()).toEqual([...profile.example.included].sort())
    expect(view.snapshot.excluded.map(row => row.id).sort()).toEqual([...profile.example.excluded].sort())
    expect(view.snapshot.included.map(partLabel)).toEqual(group!.parts.map(part => part.label))
    expect(group!.checks.map(check => check.id)).toEqual(profile.checks.filter(check =>
      check.parts === '*' || check.parts.some(id => profile.example.included.includes(id)),
    ).map(check => check.id))
    expect(view.kind).toBe(profile.kind)
    expect(publish(form, { [group!.id]: noAI }).success).toBe(true)
    expect(publish(form, { [group!.id]: noAI, [profile.example.excluded[0]!]: noAI }).success).toBe(false)
  })

  it('przechodzi pomoc techniczną, po czym wymaga ponownego potwierdzenia skutku', () => {
    const form = work(kind, scope(kind, 'part'))
    const [group] = processGroups(form)
    const answer = technical(group!, [profile.tasks[0]!])
    expect(publish(form, { [group!.id]: answer }).success).toBe(true)
    expect(evaluateGroup(group!, answer)).toMatchObject({ type: 'pass', label: signature([profile.tasks[0]!]) })
    expect(evaluateGroup(group!, { ...answer, effect: 'no' })?.type).toBe('wait')
    expect(evaluateGroup(group!, { ...answer, effect: 'unknown' })?.type).toBe('wait')
    const { effect: _, ...missing } = answer
    expect(evaluateGroup(group!, missing)).toBeNull()
    expect(publish(form, { [group!.id]: missing }).success).toBe(false)
  })

  const [whole] = processGroups(scope(kind))
  it.each([...profile.checks.map(({ id }) => id), 'rest'])('obsługuje Tak, Nie wiem i brak odpowiedzi dla %s', (id) => {
    const form = work(kind)
    const state = technical(whole!, ['search'])
    const checks = whole!.checks
    const index = checks.findIndex(check => check.id === id)
    for (const [response, type] of [['yes', 'block'], ['unknown', 'wait'], [undefined, undefined]] as const) {
      const before = index < 0 ? checks : checks.slice(0, index)
      const values = Object.fromEntries(before.map(({ id }) => [id, 'no'])) as NonNullable<GroupAnswer['checks']>
      const answer: GroupAnswer = { known: state.known, use: state.use, checks: values }
      if (response && index < 0) answer.rest = response
      if (response && index >= 0) values[id] = response
      expect(evaluateGroup(whole!, answer)?.type).toBe(type)
      expect(publish(form, { all: answer }).success).toBe(Boolean(response))
    }
  })

  it('kwalifikuje obie opisane sytuacje twórcy w ich rzeczywistym zakresie', () => {
    const scenario = examples[kind]
    const [positive] = processGroups(partScope(kind, scenario.positive))
    const [negative] = processGroups(partScope(kind, scenario.negative))
    expect(evaluateGroup(positive!, scenario.tasks.length ? technical(positive!, scenario.tasks) : noAI))
      .toMatchObject({ type: 'pass', label: signature(taskIds.filter(id => scenario.tasks.includes(id))) })
    expect(negative!.checks.some(check => check.id === scenario.check)).toBe(true)
    const checks = { [scenario.check]: 'yes' } as const
    expect(evaluateGroup(negative!, { known: 'yes', use: 'yes', checks })?.type).toBe('block')
  })
})

describe('Granice nowego formatu', () => {
  const bookRows = (patch: Record<string, Partial<ScopeRow>>) => exampleRows(profiles.book).map(row => ({
    ...row, state: 'absent' as const, ...patch[row.id],
  }))

  it('łączy tekst bez AI i odszumione zdjęcia z książki, pomijając historię okładki', () => {
    const form = work('book', {
      extent: 'part', grouping: 'each',
      rows: bookRows({ body: { state: 'included' }, photos: { state: 'included', qualifier: 's. 8–12' }, cover: { state: 'excluded' } }),
    })
    const groups = processGroups(form)
    expect(groups.map(group => group.id)).toEqual(['body', 'photos'])
    expect(groups[1]?.checks.map(check => check.id)).toEqual(['concept', 'art'])
    expect(groups[0]?.checks.map(check => check.label).join(' ')).not.toMatch(/okładk|fotograf|lektor/i)
    expect(groups[1]?.checks.map(check => check.label).join(' ')).not.toMatch(/układ stron|rozdział|okładk|lektor/i)
    const answers = { body: noAI, photos: technical(groups[1]!, ['noise']) }
    expect(publish(form, answers).success).toBe(true)
    const decision = evaluateScope(groups, answers)
    const view = publicScope(form, decision)
    expect(view.scope).toBe('tekst główny i fotografie (s. 8–12)')
    expect(view.exclude).toBe('okładka')
    expect(decision.decision).toMatchObject({ label: 'AI tylko do redukcji szumu' })
    expect(processSummaries(view.snapshot)).toEqual([
      { label: 'tekst główny', signature: 'Bez użycia AI' },
      { label: 'fotografie (s. 8–12)', signature: 'AI tylko do redukcji szumu' },
    ])
    const txt = declarationText({ ...view, status: 'active', replacement: null, number: 'ZA-2026-0010', demo: false,
      confirmation: 'Potwierdzenie', statement: 'Oświadczenie', signature: signature(['noise']), tasks: ['noise'],
      rulesVersion: RULES_VERSION, issuedAt: '2026-12-13T12:00:00Z' })
    expect(txt).toContain('fotografie (s. 8–12) — AI tylko do redukcji szumu')
    expect(txt).toContain('- okładka')
    expect(txt).not.toContain('narracja audio')
  })

  it('stosuje kolejność block, wait, niekompletna, pass i deduplikuje czynności bez utraty przypisania', () => {
    const form = work('book', {
      extent: 'all', grouping: 'each',
      rows: bookRows({ body: { state: 'included' }, photos: { state: 'included' }, cover: { state: 'included' } }),
    })
    const groups = processGroups(form)
    expect(evaluateScope(groups, { photos: { known: 'no' }, cover: { known: 'yes', use: 'yes', checks: { art: 'yes' } } })
      .attention?.group.id).toBe('cover')
    expect(evaluateScope(groups, { cover: { known: 'no' } }).decision?.type).toBe('wait')
    expect(evaluateScope(groups, { cover: noAI }).decision).toBeNull()
    const decision = evaluateScope(groups, {
      body: technical(groups[0]!, ['organize', 'typos']),
      photos: technical(groups[1]!, ['noise', 'organize']),
      cover: noAI,
    })
    expect(decision.decision).toMatchObject({ tasks: ['typos', 'noise', 'organize'] })
    expect(publicScope(form, decision).snapshot.processes.map(process => process.tasks))
      .toEqual([['typos', 'organize'], ['noise', 'organize'], []])
  })

  it('odrzuca niekompletny zakres, fikcyjne wyłączenie i zdublowaną nazwę z NFC', () => {
    const base = scope('book', 'part')
    expect(formScopeSchema.safeParse({ ...base, rows: base.rows.slice(1) }).success).toBe(false)
    expect(formScopeSchema.safeParse({ ...base, rows: base.rows.map(row => ({ ...row, state: 'included' })) }).success).toBe(false)
    expect(formScopeSchema.safeParse({ ...base, rows: [...base.rows, { id: 'custom-reserved', state: 'included', label: ' OkłaDka ' }] }).success).toBe(false)
    const custom: ScopeRow = { id: 'custom-new', state: 'included', label: 'Światło i cień' }
    expect(formScopeSchema.safeParse({ ...base, rows: [...base.rows, custom] }).success).toBe(true)
    const duplicate = { ...custom, id: 'custom-two', state: 'excluded', label: '  S\u0301WIATŁO   i cień ' }
    expect(formScopeSchema.safeParse({ ...base, rows: [...base.rows, custom, duplicate] }).success).toBe(false)
    expect(formScopeSchema.safeParse({ ...base, rows: [...base.rows, custom, custom] }).success).toBe(false)
    expect(scopeWarning(profiles.book, [...base.rows, { ...custom, label: 'ilustracje i okładka' }])).toBe('ilustracje i okładka')
    expect(scopeWarning(profiles.book, [...base.rows, custom])).toBeUndefined()
  })

  it('dziedziczy pytania kontekstu własnej części i obejmuje wszystkie pytania bez kontekstu', () => {
    const base = scope('book', 'part')
    const custom: ScopeRow = { id: 'custom-kadr', state: 'included', label: 'Kadry 01–02', context: 'photos' }
    const form = work('book', { ...base, rows: [...base.rows, custom], grouping: 'each' })
    const groups = processGroups(form)
    expect(groups[1]?.checks.map(check => check.id)).toEqual(['concept', 'art'])
    const broad = processGroups(work('book', { ...form, rows: [...base.rows, { ...custom, context: undefined }] }))
    expect(broad[1]?.checks).toHaveLength(4)
    expect(broad[1]?.noContext).toBe(true)
  })

  it('utrzymuje pierwszeństwo nieznanej czynności także po zaznaczeniu innej', () => {
    const [group] = processGroups(scope('photo'))
    const known = technical(group!, ['noise'])
    const { effect: _, ...answer } = known
    expect(evaluateGroup(group!, { ...answer, tasks: ['other', 'unknown'] })?.type).toBe('wait')
    expect(evaluateGroup(group!, { ...answer, tasks: ['other'] })?.type).toBe('block')
    expect(evaluateGroup(group!, { ...answer, tasks: [] })).toBeNull()
    expect(groupAnswerSchema.safeParse({ ...answer, tasks: ['spoofed'] }).success).toBe(false)
    expect(publish(work('photo'), { all: { ...known, tasks: ['noise', 'noise'] } }).success).toBe(false)
  })

  it('odrzuca nieznane wersje, gotowy wynik i odpowiedzi ukrytej gałęzi', () => {
    const form = work('book', scope('book', 'part'))
    expect(publish({ ...form, schemaVersion: 3 }, { body: noAI }).success).toBe(false)
    expect(publish({ ...form, rulesVersion: '0.2' }, { body: noAI }).success).toBe(false)
    expect(publish({ ...form, profileVersion: '2.0' }, { body: noAI }).success).toBe(false)
    expect(publish({ ...form, result: 'pass' }, { body: noAI }).success).toBe(false)
    expect(publish(form, { body: { ...noAI, checks: { art: 'no' } } }).success).toBe(false)
    expect(publish(form, { body: { known: 'unknown', use: 'no' } }).success).toBe(false)
    expect(publish(form, {}).success).toBe(false)
    const [group] = processGroups(form)
    const answer = { known: 'yes', use: 'yes', checks: { concept: 'unknown', writing: 'yes' } } as const
    expect(processBranch(group!, answer).questions.map(check => check.id)).toEqual(['concept'])
    expect(publish(form, { body: answer }).success).toBe(false)
  })

  it('waliduje ISBN, HTTPS i jawne publikowanie szczegółów po normalizacji', () => {
    const checksums = ['0-306-40615-2', '978 0-306-40615-7', '0-8044-2957-X']
    for (const isbn of checksums) {
      expect(formDataSchema.parse({ ...data('book'), details: { isbn } }).details.isbn).toBe(isbn)
    }
    expect(formDataSchema.safeParse({ ...data('book'), details: { isbn: '978-0-306-40615-0' } }).success).toBe(false)
    const repo = 'https://example.org/kalendarz'
    for (const invalid of ['http://example.org/', `${repo}?`, `${repo}#`, 'https://u@example.org/', 'https:///example.org', 'https://@example.org']) {
      expect(formDataSchema.safeParse({ ...data('code'), details: { repo: invalid } }).success).toBe(false)
    }
    const details = { repo, unit: 'module', module: ' src/calendar ', language: 'TypeScript' }
    const form = work('code', { details, showDetails: ['module', 'unit'] })
    const evaluation = evaluateScope(processGroups(form), { all: noAI })
    const serialized = JSON.stringify(publicScope(form, evaluation))
    expect(serialized).toContain('src/calendar')
    expect(serialized).toContain('Moduł')
    expect(serialized).not.toContain(repo)
    expect(serialized).not.toContain('TypeScript')
    expect(normalizeLine('  Ło\u0301dź\t i   Gdańsk  ')).toBe('Łódź i Gdańsk')
    expect(formDataSchema.safeParse({ ...data('code'), title: ` ${'ż'.repeat(81)} `, details }).success).toBe(false)
    expect(work('code', { details: { language: 'TypeScript', module: 'src/calendar', unit: 'module', repo }, showDetails: ['unit', 'module'] }))
      .toEqual(form)
  })
})
