import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { declarationText, formIssueSchema } from '../../shared/deklaracje'
import {
  evaluateScope, formWorkSchema, personalizedDataSchema, processGroups, publicExclusions,
  publicScope, publicScopeLabel,
} from '../../shared/formularz'
import type { FormWork, GroupAnswer, ProcessGroup, ScopeRow } from '../../shared/formularz'
import {
  boundaryValue, checkTimeRange, findVariant, media, PERSONALIZED_PROFILE_VERSION, selectedSubsetPart,
  variantExample, variantHeading, variantKey, variantParts, variants,
} from '../../shared/personalizacja'
import type { BoundaryDraft, Variant } from '../../shared/personalizacja'
import { FORM_SCHEMA_VERSION, PROFILE_VERSION, profiles } from '../../shared/profiles'
import { signature, taskIds } from '../../shared/zasady'
import type { TaskId } from '../../shared/zasady'

const noAI = { known: 'yes', use: 'no' } as const
const technical = (group: ProcessGroup, task: TaskId): GroupAnswer => ({
  known: 'yes', use: 'yes', checks: Object.fromEntries(group.checks.map(check => [check.id, 'no'])),
  rest: 'no', tasks: [task], effect: 'yes',
})
const granted = (variant: Variant): BoundaryDraft | undefined => variant.anchor === 'identify'
  ? { mode: 'identity', value: '', confirmed: true }
  : variant.anchor === 'fragment' ? {
    mode: variantKey(variant) === 'film.clip' ? 'time' : 'label', value: variant.example, confirmed: true,
  } : undefined

function draft(variant: Variant, extent: 'all' | 'part' = 'all') {
  const example = variantExample(variant)
  const subset = extent === 'part' && Boolean(selectedSubsetPart(variant))
  const rows: ScopeRow[] = extent === 'part' ? variant.primaryParts.map(({ id }) => ({
    id, state: example.included.includes(id) ? 'included' : example.excluded.includes(id) ? 'excluded' : 'absent',
  })) : []
  const boundary = subset ? { mode: 'label' as const, value: variant.example, confirmed: true } : granted(variant)
  return {
    name: example.name, title: example.title, version: example.version, details: example.details, kind: variant.kind,
    extent, grouping: 'same' as const, rows, showDetails: [],
    schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PERSONALIZED_PROFILE_VERSION, rulesVersion: '0.1' as const,
    subject: { narrower: subset, extraMedia: [], ...(boundary ? { boundary } : {}) },
  }
}

function issue(form: unknown, answers: unknown) {
  return formIssueSchema.safeParse({ form, answers, attempt: randomUUID(), confirmed: true })
}

it('podłącza wszystkie opcje trzynastu istniejących selektorów i zachowuje osiem czynności', () => {
  expect(new Set(variants.map(variantKey)).size).toBe(53)
  expect(new Set(variants.map(variant => variant.kind)).size).toBe(13)
  for (const [kind, profile] of Object.entries(profiles)) {
    const field = profile.fields.find(field => field.type === 'select')
    if (field?.type !== 'select') throw Error(kind)
    expect(variants.filter(variant => variant.kind === kind).map(variant => [variant.selector, variant.value]))
      .toEqual(field.options.map(option => [field.id, option.id]))
  }
  expect(taskIds).toHaveLength(8)
})

describe.each(variants)('$kind / $value', (variant) => {
  it('nazywa obiekt i przykładowe dane oraz daje sprawdzalny zakres częściowy i całość', () => {
    expect(variantHeading(variant)).toMatch(/podpisujesz\?$/u)
    expect(variant.fieldLabel && variant.example && variant.optionalPrompt).toBeTruthy()
    const example = variantExample(variant)
    const { name, title, version, details } = example
    expect(personalizedDataSchema.safeParse({ name, title, version, details, kind: variant.kind, showDetails: [] }).success).toBe(true)
    const form = formWorkSchema.parse(draft(variant))
    expect(form.details[variant.selector]).toBe(variant.value)
    expect(form.rows).toHaveLength(0)
    const [whole] = processGroups(form)
    expect(whole?.checks.some(check => check.label === variant.questionForFirstPart) || whole?.noContext).toBe(true)
    const preview = publicScope(form, evaluateScope([whole!], { all: noAI }))
    expect(preview.snapshot.subject?.label).toBeTruthy()
    expect(preview.snapshot.included).toHaveLength(0)
    expect(preview.snapshot.subject?.variant).toBe(variant.value)

    const part = formWorkSchema.parse(draft(variant, 'part'))
    const [group] = processGroups(part)
    expect(part.rows.map(row => row.id)).toEqual(variant.primaryParts.map(row => row.id))
    expect(group?.parts[0]?.id).toBe(example.included[0])
    expect(issue(part, { [group!.id]: noAI }).success).toBe(true)
    const result = publicScope(part, evaluateScope([group!], { [group!.id]: noAI }))
    expect(result.snapshot.excluded.map(row => row.id)).toEqual(example.excluded)
    expect(result.snapshot.included.map(row => row.id)).toEqual(example.included)
  })

  it('dobiera medium i rozróżnia cztery wyniki Zasad 0.1', () => {
    for (const extent of ['all', 'part'] as const) {
      const form = formWorkSchema.parse(draft(variant, extent))
      const [group] = processGroups(form)
      const { id, checks, priority } = group!
      expect(priority?.[0]).toBe(media[variant.primaryParts[0]!.medium].first[0])
      expect(new Set(priority).size).toBe(priority?.length)
      const allowed = priority![0]!
      const approved = technical(group!, allowed)
      expect(issue(form, { [id]: approved }).success).toBe(true)
      expect(evaluateScope([group!], { [id]: approved }).decision).toMatchObject({ label: signature([allowed]) })
      expect(evaluateScope([group!], { [id]: noAI }).decision).toMatchObject({ label: 'Bez użycia AI' })
      expect(evaluateScope([group!], { [id]: { known: 'unknown' } }).decision?.type).toBe('wait')
      expect(evaluateScope([group!], { [id]: { known: 'yes', use: 'yes', checks: { [checks[0]!.id]: 'yes' } } }).decision?.type).toBe('block')
      expect(evaluateScope([group!], { [id]: { ...approved, rest: 'yes' } }).decision?.type).toBe('block')
      expect(evaluateScope([group!], { [id]: { ...approved, effect: 'no' } }).decision?.type).toBe('wait')
    }
  })
})

describe('Granice publiczne i rzeczywisty skład', () => {
  const film = findVariant('film', 'clip')!
  const book = findVariant('book', 'print')!

  it('wymusza potwierdzenie granicy filmu także przy całym fragmencie i odczytuje poprzedni format', () => {
    const input = draft(film)
    const work = formWorkSchema.parse(input)
    const view = publicScope(work, evaluateScope(processGroups(work), { all: noAI }))
    expect(publicScopeLabel(view)).toBe('Fragment filmu · 00:02:15–00:03:20')
    expect(view.scope).toBe('')
    expect(publicExclusions(view)).toEqual([])
    expect(issue({ ...input, subject: { ...input.subject, boundary: undefined } }, { all: noAI }).success).toBe(false)
    expect(issue({ ...input, subject: { ...input.subject, boundary: { ...input.subject.boundary, confirmed: false } } }, { all: noAI }).success).toBe(false)
    expect(issue({ ...input, profileVersion: PROFILE_VERSION, subject: undefined }, { all: noAI }).success).toBe(false)
    expect(issue({ ...input, subject: { ...input.subject, fake: 'Gotowy wynik' } }, { all: noAI }).success).toBe(false)
    const prior = { ...input, details: {}, profileVersion: PROFILE_VERSION, subject: undefined }
    expect(issue(prior, { all: noAI }).success).toBe(true)
  })

  it('porównuje od–do z czasem trwania i przyjmuje jednoznaczną scenę', () => {
    expect(checkTimeRange(' 2:15  -  3:20 ', '26:10')).toEqual({ value: '00:02:15–00:03:20' })
    for (const value of ['', '00:05:00–00:02:00', '00:02:00–00:02:00', '00:00:00–00:00:61', '00:00:00–00:24:50']) {
      expect(checkTimeRange(value, '00:23:00')).toHaveProperty('error')
    }
    expect(checkTimeRange('00:02:15–00:03:20', 'czas')).toMatchObject({ durationError: true })
    expect(boundaryValue(film, { mode: 'scene', value: '7 · powrót do portu', confirmed: true }))
      .toEqual({ value: 'scena 7 · powrót do portu' })
    expect(boundaryValue(film, { mode: 'label', value: 'fragment', confirmed: true })).toHaveProperty('error')
  })

  it('dziedziczy przedział w dźwięku filmu i zachowuje identyczny opis w pliku tekstowym', () => {
    const input = draft(film, 'part')
    const work = formWorkSchema.parse({ ...input, rows: film.primaryParts.map(part => ({
      id: part.id, state: part.id === 'sound' ? 'included' : part.id === 'footage' ? 'excluded' : 'absent',
    })) })
    const result = publicScope(work, evaluateScope(processGroups(work), { sound: noAI }))
    expect(result.snapshot.subject?.label).toBe('Dźwięk filmu · 00:02:15–00:03:20')
    expect(publicExclusions(result)).toEqual(['obraz we fragmencie'])
    expect(declarationText({
      ...result, number: 'ZA-2026-0010', demo: false, status: 'active', replacement: null, tasks: [], signature: 'Bez użycia AI',
      statement: 'Oświadczenie', confirmation: 'Potwierdzenie', rulesVersion: '0.1', issuedAt: '2026-12-13T10:00:00Z',
    })).toContain(result.snapshot.subject!.label)
  })

  it('przechowuje publiczny alias modułu niezależnie od prywatnej ścieżki i widoczności szczegółów', () => {
    const input = draft(findVariant('code', 'module')!)
    const details = { ...input.details, module: 'private/calendar', revision: 'sekretna-rewizja', repo: 'https://example.org/kalendarz' }
    const subject = { ...input.subject, boundary: { mode: 'label', value: 'Kalendarz', confirmed: true } }
    const work = formWorkSchema.parse({ ...input, details, subject })
    const result = publicScope(work, evaluateScope(processGroups(work), { all: noAI }))
    expect(publicScopeLabel(result)).toBe('Moduł programu · Kalendarz')
    expect(JSON.stringify(result)).not.toMatch(/private|rewizja|example\.org/)
    const withRepo = formWorkSchema.parse({ ...input, details, subject, showDetails: ['repo'] })
    expect(publicScopeLabel(publicScope(withRepo, evaluateScope(processGroups(withRepo), { all: noAI }))))
      .toBe(publicScopeLabel(result))
    expect(issue({ ...input, details, subject, showDetails: ['module'] }, { all: noAI }).success).toBe(false)
    expect(issue({ ...input, details, subject: { ...subject, boundary: { ...subject.boundary, value: 'private/calendar' } } }, { all: noAI }).success)
      .toBe(false)
  })

  it('oddziela fotografię od tekstu, odtwarza też pytania audiobooka po jawnym dodaniu dźwięku', () => {
    const photo = findVariant('photo', 'single')!
    const simple = processGroups(formWorkSchema.parse(draft(photo)))[0]!
    const input = draft(book, 'part')
    const work = formWorkSchema.parse({ ...input, rows: book.primaryParts.map(part => ({
      id: part.id, state: part.id === 'photos' ? 'included' : part.id === 'cover' ? 'excluded' : 'absent',
    })) })
    const pictures = processGroups(work)[0]!
    expect(pictures.priority).toEqual(['noise', 'mask', 'organize'])
    expect(pictures.priority).toEqual(simple.priority)
    expect(pictures.checks.map(check => check.label).join(' ')).not.toMatch(/rozdział|okładk|głos/)
    const full = draft(book)
    expect(processGroups(formWorkSchema.parse(full))[0]?.checks.some(check => check.id === 'media-sound')).toBe(false)
    const withAudio = formWorkSchema.parse({ ...full, subject: { ...full.subject, extraMedia: ['sound'] } })
    expect(processGroups(withAudio)[0]?.checks.some(check => check.id === 'media-sound')).toBe(true)
    const forecast = draft(findVariant('music', 'score')!)
    expect(processGroups(formWorkSchema.parse(forecast))[0]?.checks.some(check => check.id === 'media-sound')).toBe(false)
  })

  it('rozwiązuje pytania samych dialogów, tekstów interfejsu, występu i napisów podcastu', () => {
    for (const [kind, variantId, part, expected] of [
      ['illustration', 'comic', 'dialogs', 'text'], ['design', 'ux', 'copy', 'text'],
      ['other', 'event', 'main', 'performance'], ['podcast', 'talk', 'captions', 'words'],
      ['text', 'interview', 'answers', 'words'], ['subtitles', 'translation', 'timing', 'timing'],
    ] as const) {
      const variant = findVariant(kind, variantId)!
      const input = draft(variant, 'part')
      const work = formWorkSchema.parse({
        ...input, rows: variant.primaryParts.map(item => ({
          id: item.id, state: item.id === part ? 'included' : item.id === variant.primaryParts.find(item => item.id !== part)?.id ? 'excluded' : 'absent',
        })),
      })
      const [group] = processGroups(work)
      expect(group?.checks.map(check => check.id)).toEqual(['ideas', `media-${expected}`])
      expect(group?.priority).toEqual(media[expected].first)
    }
  })

  it('odłącza materiał źródłowy od pliku napisów i dołącza po świadomym wyborze', () => {
    const variant = findVariant('subtitles', 'translation')!
    const input = draft(variant)
    expect(variantParts('subtitles', variant).extras.some(part => part.id === 'source')).toBe(false)
    const simple = processGroups(formWorkSchema.parse(input))[0]
    expect(simple?.checks.some(check => check.id === 'media-video')).toBe(false)
    const plus = processGroups(formWorkSchema.parse({ ...input, subject: { ...input.subject, includeSource: true } }))[0]
    expect(plus?.checks.some(check => check.id === 'media-video')).toBe(true)
  })
})
