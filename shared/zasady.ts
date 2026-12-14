import { z } from 'zod'
import copy from './teksty-pl.json' with { type: 'json' }

export const RULES_VERSION = '0.1'
export const STATEMENT_VERSION = 2 as const

export const confirmationText = 'Potwierdzam zgodność deklaracji z moją wiedzą i biorę odpowiedzialność za jej treść. W razie błędu skoryguję deklarację.'

export const workKinds = [
  'Tekst', 'Książka', 'Ilustracja', 'Fotografia', 'Grafika', 'Muzyka',
  'Podcast', 'Film', 'Napisy', 'Rękodzieło', 'Projekt', 'Kod', 'Inna praca',
] as const

export const technicalTasks = [
  { id: 'typos', label: 'Poprawa literówek', phrase: 'poprawy literówek' },
  { id: 'punctuation', label: 'Korekta interpunkcji', phrase: 'korekty interpunkcji' },
  { id: 'noise', label: 'Redukcja szumu', phrase: 'redukcji szumu' },
  { id: 'mask', label: 'Zaznaczenie obszaru do ręcznej edycji', phrase: 'zaznaczenia obszaru do ręcznej edycji' },
  { id: 'search', label: 'Wyszukanie źródeł', phrase: 'wyszukania źródeł' },
  { id: 'organize', label: 'Porządkowanie plików według moich kryteriów', phrase: 'porządkowania plików' },
  { id: 'dictate', label: 'Wierny zapis dyktowanej wypowiedzi', phrase: 'zapisu dyktowanej wypowiedzi' },
  { id: 'transcribe', label: 'Transkrypcja nagrania', phrase: 'transkrypcji' },
] as const

export type TaskId = (typeof technicalTasks)[number]['id']
export const taskIds = technicalTasks.map(task => task.id)

export function normalizeText(value: string) {
  return value
    // Exclude nonprinting control and direction markers before saving or exporting.
    .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim()
    .replace(/\s+/gu, ' ')
    .normalize('NFC')
}

export function normalizeSearch(value: string) {
  return normalizeText(value).toLocaleLowerCase('pl-PL').replace(/ł/g, 'l')
    .normalize('NFD').replace(/\p{M}/gu, '')
}

export function normalizeLine(value: string) {
  return normalizeText(value.replace(/\s+/gu, ' ').replace(/\p{Surrogate}/gu, '�'))
}

export function shortText(limit: number, required = 'Uzupełnij to pole.') {
  return z.string().transform(normalizeText).pipe(
    z.string().min(1, required).max(limit, `Użyj najwyżej ${limit} znaków.`),
  )
}

function normalizePartList(value: string) {
  return value.split(/\r\n|[\r\n\u2028\u2029]/u)
    .map(line => normalizeText(line.replace(/\t/g, ' ')))
    .filter(Boolean)
    .join(', ')
}

const partListInput = (limit: number) => z.string().transform(normalizePartList).pipe(
  z.string().max(limit, `Użyj najwyżej ${limit} znaków.`),
)

const workInput = z.strictObject({
  name: shortText(54, copy.validation.name),
  title: shortText(80, copy.validation.title),
  kind: z.enum(workKinds, { error: copy.validation.kind }),
  version: shortText(32, copy.validation.version),
  extent: z.enum(['all', 'part'], { error: copy.validation.extent }),
  scope: partListInput(58).default(''),
  exclude: partListInput(72).default(''),
})
const scopeFields = z.object({
  extent: workInput.shape.extent, scope: workInput.shape.scope, exclude: workInput.shape.exclude,
})
const canCheckScope = ({ value }: { value: unknown }) => scopeFields.safeParse(value).success
const listItems = (value: string) => value.split(/[,;]/u).map(item => item.trim()).filter(Boolean)

function sharedPart(included: string[], excluded: string[]) {
  const key = (part: string) => part.toLocaleLowerCase('pl-PL')
  const excludedKeys = new Set(excluded.map(key))
  return included.find(part => excludedKeys.has(key(part)))
}

type WorkParts = { scope: string, exclude: string }

function repeatedPart(work: WorkParts) {
  return sharedPart(listItems(work.scope), listItems(work.exclude))
}

export function possibleRepeatedPart(work: WorkParts) {
  const included = listItems(normalizePartList(work.scope))
  const excluded = listItems(normalizePartList(work.exclude))
  if (sharedPart(included, excluded)) return

  const splitConjunctions = (parts: string[]) => parts.flatMap(part => part.split(/ (?:i|oraz) /iu))
  return sharedPart(included, splitConjunctions(excluded)) ?? sharedPart(excluded, splitConjunctions(included))
}

const validatedWork = workInput
  .refine(work => work.extent !== 'part' || listItems(work.scope).length > 0, {
    path: ['scope'], error: copy.validation.scope, when: canCheckScope,
  })
  .refine(work => work.extent !== 'part' || listItems(work.exclude).length > 0, {
    path: ['exclude'], error: copy.validation.exclude, when: canCheckScope,
  })
  .refine(work => work.extent !== 'part' || !repeatedPart(work), {
    path: ['exclude'],
    when: canCheckScope,
    error: issue => {
      const part = repeatedPart(scopeFields.parse(issue.input))!
      return copy.validation.overlap.replace('{part}', () => part)
    },
  })

export const workSchema = z.preprocess((value) => {
  if (value && typeof value === 'object' && 'extent' in value && value.extent === 'all') {
    return { ...value, scope: '', exclude: '' }
  }
  return value
}, validatedWork)

export type Work = z.output<typeof workSchema>

const response = z.enum(['', 'yes', 'no', 'unknown'])

export const answersSchema = z.strictObject({
  known: response,
  use: response,
  creative: response,
  tasks: z.array(z.string().max(40)).max(10),
  effect: response,
})

export type Answers = z.infer<typeof answersSchema>

export function emptyAnswers(): Answers {
  return { known: '', use: '', creative: '', tasks: [], effect: '' }
}

export type Qualification =
  | { type: 'pass', tasks: TaskId[], label: string }
  | { type: 'wait' | 'block', title: string, detail: string }
  | null

function wait(detail: string): Qualification {
  return { type: 'wait', title: copy.outcome.waitTitle, detail }
}

function block(detail: string): Qualification {
  return { type: 'block', title: copy.outcome.blockTitle, detail }
}

function pass(tasks: TaskId[]): Qualification {
  return { type: 'pass', tasks, label: signature(tasks) }
}

export function evaluateProcess(answers: Answers): Qualification {
  const { known, use, creative, tasks, effect } = answers
  if (!known) return null
  if (known !== 'yes') return wait(copy.outcome.known)
  if (!use) return null
  if (use === 'no') return pass([])
  if (use !== 'yes') return wait(copy.outcome.use)
  if (!creative) return null
  if (creative === 'yes') {
    return block(copy.outcome.blockCreative)
  }
  if (creative !== 'no') return wait(copy.outcome.creative)
  if (!tasks.length) return null
  if (tasks.includes('unknown')) return wait(copy.outcome.unknown)
  if (tasks.some(task => !taskIds.some(allowed => allowed === task))) {
    return block(copy.outcome.blockOther)
  }
  if (!effect) return null
  if (effect !== 'yes') return wait(copy.outcome.effect)
  return pass(taskIds.filter(task => tasks.includes(task)))
}

function taskList(tasks: readonly TaskId[]) {
  return new Intl.ListFormat('pl', { type: 'conjunction' }).format(
    tasks.map(id => technicalTasks.find(task => task.id === id)!.phrase),
  )
}

export function signature(tasks: readonly TaskId[]) {
  return tasks.length ? `AI tylko do ${taskList(tasks)}` : 'Bez użycia AI'
}

export function scopeText(work: Pick<Work, 'scope' | 'exclude'>) {
  return work.scope ? `${work.scope} · poza deklaracją: ${work.exclude}` : 'Cała praca'
}

export function statement(work: Work, tasks: readonly TaskId[]) {
  const partial = work.extent === 'part'
  if (!tasks.length) return partial ? copy.statement.nonePart : copy.statement.none
  const template = partial ? copy.statement.helpPart : copy.statement.help
  return template.replace('{tasksGenitive}', () => taskList(tasks))
}

export function legacyStatement(work: Work, tasks: readonly TaskId[]) {
  const subject = work.scope
    ? `Deklaracja obejmuje wyłącznie „${work.scope}”. Wyłączam z niej „${work.exclude}”.`
    : 'Deklaracja obejmuje całą pracę.'
  const activity = tasks.length
    ? `W tym zakresie AI użyto wyłącznie do ${taskList(tasks)}. Efekt każdej czynności został sprawdzony.`
    : 'Praca we wskazanym zakresie powstała bez użycia AI, od pomysłu po ostatnie poprawki.'
  return `Jako ${work.name} składam oświadczenie dotyczące pracy „${work.title}” (${work.version}). ${subject} ${activity}`
}
