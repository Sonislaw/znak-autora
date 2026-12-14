import { z } from 'zod'
import catalog from './warianty.pl.json' with { type: 'json' }
import { profiles, isVisibleField } from './profiles'
import type { DetailField, ProfileId, ProfilePart } from './profiles'
import { normalizeLine } from './zasady'
import type { TaskId } from './zasady'

export const PERSONALIZED_PROFILE_VERSION = 'personalizacja-1.1' as const
export type MediumId = keyof typeof catalog.media
export const mediumIds = Object.keys(catalog.media) as [MediumId, ...MediumId[]]
export const media = catalog.media as Record<MediumId, { label: string, first: TaskId[], hint: string, question: string }>

export interface VariantPart extends ProfilePart {
  medium: MediumId
}

export interface Variant {
  kind: ProfileId
  selector: string
  value: string
  variantLabel: string
  subject: string
  fieldLabel: string
  example: string
  anchor: 'fragment' | 'identify' | 'ifNarrowed'
  primaryParts: VariantPart[]
  questionForFirstPart: string
  optionalPrompt: string
}

export const variants = catalog.variants as Variant[]
export const variantsFor = (kind: ProfileId) => variants.filter(variant => variant.kind === kind)
export const variantSelector = (kind: ProfileId) => variantsFor(kind)[0]!.selector
export const findVariant = (kind: ProfileId, value?: string) =>
  variants.find(variant => variant.kind === kind && variant.value === value)
export const selectedVariant = (kind: ProfileId, details: Record<string, string>) =>
  findVariant(kind, details[variantSelector(kind)])

const originalMedia: Record<ProfileId, Record<string, MediumId>> = {
  text: { body: 'text', heading: 'text', intro: 'text', quotes: 'words', notes: 'text', visuals: 'art', translation: 'translation' },
  book: { body: 'text', translation: 'translation', illustrations: 'art', photos: 'photo', cover: 'layout', layout: 'layout', notes: 'text', voice: 'sound' },
  illustration: { art: 'art', plates: 'art', insets: 'art', letters: 'layout', border: 'layout', cover: 'layout' },
  photo: { image: 'photo', series: 'photo', caption: 'text', layout: 'layout', cover: 'layout' },
  graphic: { sign: 'layout', type: 'layout', layout: 'layout', photo: 'photo', art: 'art', copy: 'text', mockup: 'layout' },
  music: { lyrics: 'text', music: 'score', arrangement: 'score', voice: 'sound', instruments: 'sound', mix: 'sound', art: 'layout' },
  podcast: { script: 'text', speech: 'sound', narration: 'sound', edit: 'sound', music: 'score', video: 'video', captions: 'words', description: 'text', art: 'layout' },
  film: { script: 'text', footage: 'video', editing: 'video', fx: 'video', voice: 'sound', sound: 'sound', captions: 'words', poster: 'layout' },
  subtitles: { dialog: 'words', translation: 'translation', timing: 'timing', sdh: 'text', speaker: 'words', layout: 'layout', source: 'video' },
  craft: { object: 'object', pattern: 'object', manual: 'text', package: 'layout', photo: 'photo', copy: 'text' },
  design: { idea: 'design', sketch: 'design', model: 'design', visual: 'art', docs: 'text', presentation: 'layout' },
  code: { architecture: 'code', source: 'code', tests: 'code', config: 'code', docs: 'text', ui: 'layout', vendor: 'code' },
  other: { main: 'general', extra: 'general', docs: 'text', promo: 'layout' },
}

export function variantParts(kind: ProfileId, variant?: Variant, includeSource = false) {
  const primary = variant?.primaryParts ?? profiles[kind].parts.map(part => ({
    ...part, medium: originalMedia[kind][part.id] ?? 'general' as const,
  }))
  const known = new Map(primary.map(part => [part.id, part]))
  const extras: VariantPart[] = []
  for (const part of profiles[kind].parts) {
    if (known.has(part.id) || (kind === 'subtitles' && variant && part.id === 'source' && !includeSource)) continue
    extras.push({ ...part, medium: originalMedia[kind][part.id] ?? 'general' })
  }
  if (kind === 'subtitles' && variant && includeSource) {
    return { primary: [...primary, ...extras.filter(part => part.id === 'source')], extras: extras.filter(part => part.id !== 'source') }
  }
  return { primary, extras }
}

const variantFields: Record<string, DetailField> = {
  'text.other': { id: 'textForm', type: 'text', label: 'Jaka to forma tekstu?', limit: 45, hint: 'felieton' },
  'music.score': { id: 'ensemble', type: 'text', label: 'Obsada partytury', limit: 60, hint: 'kwartet smyczkowy' },
  'design.ux': { id: 'platform', type: 'text', label: 'Platforma lub zestaw ekranów', limit: 60, range: true, hint: 'mobile, ekrany 1–4' },
}

export function fieldsForVariant(kind: ProfileId, details: Record<string, string>, personalized: boolean) {
  const variant = personalized ? selectedVariant(kind, details) : undefined
  const original = profiles[kind].fields.filter(field => isVisibleField(field, details))
  if (!variant) return original
  const added = variantFields[`${kind}.${variant.value}`]
  return [
    ...original.filter(field => variant.anchor !== 'fragment' || !(
      (kind === 'film' && field.id === 'timecode') || (kind === 'subtitles' && field.id === 'range')
    )),
    ...(added ? [added] : []),
  ]
}

const focusFields: Record<string, string[]> = {
  'text.article': ['publication'], 'text.other': ['textForm'],
  'book.print': ['volume'], 'book.audio': ['audioEdition'],
  'illustration.series': ['plates'], 'photo.series': ['frames'],
  'graphic.poster': ['size'], 'graphic.logo': ['variant'], 'graphic.identity': ['family'],
  'music.score': ['ensemble'], 'music.recording': ['artist'], 'music.album': ['track'],
  'film.episode': ['episode'],
  'subtitles.same': ['targetLanguage'], 'subtitles.translation': ['sourceLanguage', 'targetLanguage'],
  'subtitles.sdh': ['targetLanguage'], 'craft.series': ['pieces'],
  'design.ux': ['platform'], 'design.other': ['area'],
}

export const emphasizedFields = (variant?: Variant) => variant ? focusFields[`${variant.kind}.${variant.value}`] ?? [] : []

const titlesByKind: Record<ProfileId, string> = {
  text: 'Który tekst podpisujesz?', book: 'Które wydanie podpisujesz?', illustration: 'Którą ilustrację podpisujesz?',
  photo: 'Które zdjęcie podpisujesz?', graphic: 'Którą grafikę podpisujesz?', music: 'Którą pracę muzyczną podpisujesz?',
  podcast: 'Który odcinek podpisujesz?', film: 'Który film podpisujesz?', subtitles: 'Którą ścieżkę napisów podpisujesz?',
  craft: 'Które rękodzieło podpisujesz?', design: 'Którą wersję projektu podpisujesz?', code: 'Którą wersję kodu podpisujesz?',
  other: 'Którą pracę podpisujesz?',
}
const variantHeadings: Record<string, string> = {
  'text.article': 'Który artykuł podpisujesz?', 'text.essay': 'Który esej podpisujesz?', 'text.interview': 'Który wywiad podpisujesz?',
  'text.fiction': 'Które opowiadanie podpisujesz?', 'text.poem': 'Który wiersz podpisujesz?',
  'book.audio': 'Który audiobook podpisujesz?', 'book.ebook': 'Który e-book podpisujesz?',
  'illustration.series': 'Który cykl ilustracji podpisujesz?', 'illustration.comic': 'Którą planszę komiksu podpisujesz?',
  'photo.series': 'Którą serię zdjęć podpisujesz?', 'photo.album': 'Który album fotograficzny podpisujesz?',
  'graphic.poster': 'Który plakat podpisujesz?', 'graphic.logo': 'Które logo podpisujesz?',
  'music.score': 'Którą partyturę podpisujesz?', 'music.album': 'Który album muzyczny podpisujesz?', 'music.recording': 'Które nagranie podpisujesz?',
  'podcast.solo': 'Który monolog podpisujesz?', 'film.episode': 'Który odcinek podpisujesz?', 'film.clip': 'Który fragment filmu podpisujesz?',
  'craft.pattern': 'Który wzór podpisujesz?', 'design.ux': 'Który interfejs podpisujesz?',
  'code.module': 'Którą wersję modułu podpisujesz?', 'code.library': 'Którą wersję biblioteki podpisujesz?',
  'code.change': 'Który zestaw zmian podpisujesz?', 'other.event': 'Które wykonanie podpisujesz?',
}

export function variantHeading(variant: Variant) {
  return variantHeadings[`${variant.kind}.${variant.value}`] ?? titlesByKind[variant.kind]
}

export const variantKey = (variant?: Variant) => variant ? `${variant.kind}.${variant.value}` : ''
const identificationLabels: Record<string, [string, string]> = {
  'text.article': ['Tytuł artykułu', 'Wydanie lub data publikacji'],
  'text.essay': ['Tytuł eseju', 'Zbiór, rozdział lub wersja'],
  'text.interview': ['Tytuł wywiadu', 'Wersja, data lub rola w wywiadzie'],
  'text.fiction': ['Tytuł opowiadania', 'Wersja, cykl lub rozdział'],
  'text.poem': ['Tytuł lub incipit wiersza', 'Tomik, numer lub wersja wiersza'],
  'text.other': ['Tytuł tekstu', 'Oznaczenie wersji tekstu'],
  'book.print': ['Tytuł książki', 'Wydanie, tom lub data'],
  'book.ebook': ['Tytuł e-booka', 'Format i wersja e-booka'],
  'book.audio': ['Tytuł audiobooka', 'Wersja nagrania'],
  'book.mixed': ['Tytuł wydania łączonego', 'Nośniki i wersje wydania'],
  'illustration.single': ['Tytuł ilustracji', 'Numer planszy lub wersja'],
  'illustration.series': ['Tytuł cyklu ilustracji', 'Wersja cyklu'],
  'illustration.comic': ['Tytuł komiksu', 'Zeszyt, strona lub wersja planszy'],
  'photo.single': ['Tytuł zdjęcia', 'Data lub wersja obróbki'],
  'photo.series': ['Tytuł serii zdjęć', 'Wersja serii lub data'],
  'photo.album': ['Tytuł albumu fotograficznego', 'Wydanie lub wersja albumu'],
  'graphic.poster': ['Nazwa plakatu', 'Wariant lub wydanie plakatu'],
  'graphic.logo': ['Nazwa logo', 'Odmiana lub wersja znaku'],
  'graphic.identity': ['Nazwa identyfikacji wizualnej', 'Wydanie zestawu'],
  'graphic.web': ['Nazwa grafiki cyfrowej', 'Kanał i wersja grafiki'],
  'graphic.other': ['Nazwa grafiki', 'Format lub wersja grafiki'],
  'music.score': ['Tytuł partytury', 'Wersja partytury lub rewizja'],
  'music.track': ['Tytuł utworu', 'Wersja utworu'],
  'music.recording': ['Tytuł nagrania', 'Wersja nagrania lub miksu'],
  'music.album': ['Tytuł albumu muzycznego', 'Wydanie albumu'],
  'podcast.talk': ['Tytuł rozmowy', 'Odcinek, wersja lub rola'],
  'podcast.story': ['Tytuł reportażu', 'Wersja lub część cyklu'],
  'podcast.solo': ['Tytuł monologu', 'Numer lub wersja monologu'],
  'podcast.video': ['Tytuł wideopodcastu', 'Numer odcinka lub wersja obrazu'],
  'film.movie': ['Tytuł filmu', 'Wersja montażu lub język'],
  'film.episode': ['Tytuł serialu lub odcinka', 'Sezon i odcinek lub wersja'],
  'film.short': ['Tytuł krótkiego materiału', 'Kanał lub wariant publikacji'],
  'film.clip': ['Tytuł filmu', 'Wersja montażu filmu'],
  'subtitles.same': ['Tytuł materiału z napisami', 'Język lub wersja napisów'],
  'subtitles.translation': ['Tytuł tłumaczonego materiału', 'Wersja ścieżki tłumaczenia'],
  'subtitles.sdh': ['Tytuł materiału z napisami SDH', 'Wersja lub język napisów SDH'],
  'subtitles.forced': ['Tytuł materiału z wybranymi kwestiami', 'Wersja ścieżki wybranych kwestii'],
  'craft.piece': ['Nazwa przedmiotu', 'Oznaczenie egzemplarza lub data'],
  'craft.series': ['Nazwa kolekcji', 'Wersja kolekcji lub data'],
  'craft.pattern': ['Nazwa wzoru', 'Wariant lub wersja wzoru'],
  'design.architecture': ['Nazwa projektu architektonicznego', 'Etap lub rewizja'],
  'design.interior': ['Nazwa wnętrza lub projektu', 'Pomieszczenie, wariant lub rewizja'],
  'design.product': ['Nazwa produktu', 'Model lub rewizja produktu'],
  'design.ux': ['Nazwa interfejsu', 'Wersja interfejsu'],
  'design.other': ['Nazwa opracowania', 'Dziedzina, rewizja lub data'],
  'code.app': ['Nazwa aplikacji', 'Platforma lub wydanie aplikacji'],
  'code.library': ['Nazwa biblioteki lub pakietu', 'Wersja pakietu lub tag'],
  'code.module': ['Publiczna nazwa modułu', 'Wersja modułu lub tag'],
  'code.change': ['Nazwa zestawu zmian', 'Publiczne oznaczenie wersji'],
  'other.item': ['Nazwa obiektu', 'Wersja lub data wykonania'],
  'other.collection': ['Nazwa zbioru prac', 'Wydanie lub wersja zbioru'],
  'other.event': ['Nazwa wydarzenia lub występu', 'Które wykonanie lub pokaz?'],
  'other.digital': ['Nazwa publikacji cyfrowej', 'Wersja publikacji lub sekcja'],
}

export function variantWorkFields(variant: Variant) {
  const [title, version] = identificationLabels[variantKey(variant)]
    ?? [profiles[variant.kind].title, profiles[variant.kind].version]
  return { title, version }
}

const subsetParts: Record<string, string> = {
  'photo.series': 'image', 'illustration.series': 'art', 'music.album': 'tracks',
  'craft.series': 'object', 'other.collection': 'main',
}
export const selectedSubsetPart = (variant?: Variant) => subsetParts[variantKey(variant)]

const sampleTitle: Record<string, string> = {
  'text.essay': 'Eseje znad morza', 'text.interview': 'Głosy portu', 'text.fiction': 'Opowieści portowe', 'text.poem': 'Zatoka',
  'illustration.comic': 'Przygody latarniczki', 'photo.single': 'Pomost o świcie', 'graphic.logo': 'Logo festiwalu fal',
  'graphic.identity': 'System marki Fala', 'graphic.web': 'Cyfrowy plakat festiwalu', 'graphic.other': 'Infografika o falach',
  'podcast.story': 'Port nocą', 'podcast.solo': 'Notatki ze szlaku', 'craft.pattern': 'Motyw Fala', 'design.ux': 'System rezerwacji',
  'code.module': 'Moduł kalendarza', 'code.library': 'Biblioteka kalendarza', 'code.change': 'Aktualizacja kalendarza',
  'other.event': 'Poranny pokaz dźwiękowy', 'other.collection': 'Fala · zbiór instalacji', 'other.digital': 'Atlas interaktywny',
}

export function variantExample(variant: Variant) {
  const profile = profiles[variant.kind]
  const primary = variantParts(variant.kind, variant).primary
  const details: Record<string, string> = { ...profile.example.details, [variant.selector]: variant.value }
  const key = variantKey(variant)
  if (key === 'music.score') details.ensemble = 'kwartet smyczkowy'
  if (key === 'music.recording') details.artist = 'Trio Portowe'
  if (key === 'design.ux') details.platform = 'mobile, ekrany 1–4'
  if (key === 'subtitles.translation') Object.assign(details, { sourceLanguage: 'czeski', targetLanguage: 'polski' })
  if (key === 'text.other') details.textForm = 'felieton'
  const specificVersion = /^(?:film\.clip|subtitles\.forced|code\.module)$/u.test(key)
    ? profile.example.version : variant.example
  return {
    name: profile.example.name,
    title: sampleTitle[key] ?? profile.example.title,
    version: specificVersion.length <= 32 ? specificVersion : profile.example.version,
    details,
    included: [primary[0]!.id],
    excluded: key === 'book.print' ? ['illustrations', 'cover'] : [primary.at(-1)!.id],
  }
}

export const boundaryModes = ['label', 'identity', 'time', 'scene'] as const
export type BoundaryMode = typeof boundaryModes[number]
export const mediumSchema = z.enum(mediumIds, { error: 'Wybierz medium z listy.' })
export const subjectSchema = z.strictObject({
  narrower: z.boolean(),
  extraMedia: z.array(mediumSchema).max(mediumIds.length),
  includeSource: z.boolean().optional(),
  boundary: z.strictObject({
    mode: z.enum(boundaryModes),
    value: z.string().transform(normalizeLine).pipe(z.string().max(80, 'Użyj najwyżej 80 znaków.')),
    confirmed: z.boolean(),
  }).optional(),
})
export type SubjectSettings = z.output<typeof subjectSchema>
export type BoundaryDraft = NonNullable<SubjectSettings['boundary']>

export function boundaryRequired(variant: Variant | undefined, narrower: boolean) {
  return narrower || Boolean(variant && variant.anchor !== 'ifNarrowed')
}

function seconds(value: string) {
  if (!/^(?:\d{1,3}:)?\d{1,3}:\d{2}$/u.test(value)) return
  const parts = value.split(':').map(Number)
  const [hours, minutes, seconds] = parts.length === 2 ? [0, ...parts] : parts
  if (seconds! >= 60 || (parts.length === 3 && minutes! >= 60)) return
  return hours! * 3600 + minutes! * 60 + seconds!
}

function time(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':')
}

export function checkTimeRange(value: string, duration?: string) {
  const items = normalizeLine(value).split(/\s*(?:[-‐‑‒–—]|\sdo\s)\s*/iu)
  if (items.length !== 2) return { error: 'Podaj początek i koniec, np. 00:02:15–00:03:20.' }
  const start = seconds(items[0]!)
  const end = seconds(items[1]!)
  if (start === undefined || end === undefined) return { error: 'Podaj poprawny czas początku i końca.' }
  if (start >= end) return { error: 'Początek fragmentu musi być przed końcem.' }
  if (duration) {
    const limit = seconds(normalizeLine(duration))
    if (limit === undefined) return { error: 'Sprawdź wpisany czas trwania filmu.', durationError: true }
    if (end > limit) return { error: 'Koniec fragmentu przekracza czas trwania filmu.' }
  }
  return { value: `${time(start)}–${time(end)}` }
}

export function boundaryValue(variant: Variant | undefined, boundary: BoundaryDraft, duration?: string) {
  const value = normalizeLine(boundary.value)
  if (boundary.mode === 'identity') {
    return variant?.anchor === 'identify' && !value ? { value: '' } : { error: 'Podaj publiczne oznaczenie zakresu.' }
  }
  if (!value) {
    return { error: variantKey(variant) === 'film.clip'
      ? 'Podaj publiczne oznaczenie fragmentu lub wybierz cały film.'
      : 'Podaj publiczne oznaczenie przedmiotu deklaracji.' }
  }
  if (value.length > 80) return { error: 'Użyj najwyżej 80 znaków.' }
  if (variantKey(variant) === 'film.clip') {
    if (boundary.mode === 'time') return checkTimeRange(value, duration)
    if (boundary.mode !== 'scene') return { error: 'Wybierz przedział czasu albo numer lub nazwę sceny.' }
    if (!/[\p{L}\p{N}]/u.test(value) || /\d+:\d+/u.test(value)) return { error: 'Wpisz numer albo nazwę sceny.' }
    return { value: /^scen[ay]\s/iu.test(value) ? value : `scena ${value}` }
  }
  if (variantKey(variant) === 'subtitles.forced' && boundary.mode === 'time') return checkTimeRange(value)
  if (boundary.mode !== 'label') return { error: 'Użyj publicznej nazwy lub oznaczenia.' }
  if (!/[\p{L}\p{N}]/u.test(value)) return { error: 'Podaj rozpoznawalną nazwę lub numer.' }
  if (variant?.kind === 'code' && /[\\/]|^\w+:|[?#]/u.test(value)) {
    return { error: 'Podaj publiczny alias bez ścieżki, adresu i parametrów.' }
  }
  return { value }
}

export interface PublicSubject {
  label: string
  variant?: string
  marker?: string
  mode?: BoundaryMode
  outside?: string
  narrower?: boolean
}

const outsideSubjects: Record<string, string> = {
  'photo.series': 'pozostałe kadry', 'photo.album': 'pozostałe strony albumu',
  'music.album': 'pozostałe nagrania', 'illustration.series': 'pozostałe plansze',
  'craft.series': 'pozostałe przedmioty', 'other.collection': 'pozostałe elementy',
  'subtitles.forced': 'pozostałe kwestie',
}

export function subjectLabel(work: {
  kind: ProfileId
  title: string
  version: string
  details: Record<string, string>
  extent: 'all' | 'part'
  rows: { id: string, state: string, label?: string, qualifier?: string }[]
}, settings: SubjectSettings): PublicSubject | undefined {
  const variant = selectedVariant(work.kind, work.details)
  const key = variantKey(variant)
  const included = work.rows.filter(row => row.state === 'included')
  const boundary = boundaryRequired(variant, settings.narrower) ? settings.boundary : undefined
  const marker = boundary?.confirmed ? boundaryValue(variant, boundary, work.details.length).value : undefined
  if (!variant && marker === undefined && work.kind !== 'other') return
  const only = included.length === 1 ? included[0] : undefined
  const capitalize = (value: string) => value[0]?.toLocaleUpperCase('pl-PL') + value.slice(1)
  let base = variant?.subject ?? work.title
  if (work.kind === 'other') base = capitalize(work.details.description || work.title)
  if (key === 'film.clip' && work.extent === 'part' && only?.id === 'sound') base = 'Dźwięk filmu'
  if (key === 'photo.series' && marker) base = `Seria „${work.title}”`
  if (key === 'photo.series' && work.extent === 'all' && !marker) base = 'Wszystkie zdjęcia w serii'
  if (work.kind === 'book' && only?.id === 'photos' && !marker) base = ['Fotografie', only.qualifier].filter(Boolean).join(' · ')
  const outside = (settings.narrower || key === 'subtitles.forced') ? outsideSubjects[key] : undefined
  let label = base
  if (marker === '' && boundary?.mode === 'identity') label = `${work.title} · ${work.version}`
  else if (marker && key === 'code.module' && /^moduł(?:\s|$)/iu.test(marker)) label = `${marker} · ${work.version}`
  else if (marker) label = `${base} · ${marker}`
  return {
    label,
    ...(variant ? { variant: variant.value } : {}),
    ...(marker !== undefined && boundary ? { marker: boundary.value, mode: boundary.mode } : {}),
    ...(settings.narrower ? { narrower: true } : {}),
    ...(outside ? { outside } : {}),
  }
}
