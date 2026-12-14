import { exampleRows, isCustomPart } from '#shared/formularz'
import type { DraftRow, ScopeRow } from '#shared/formularz'
import {
  boundaryRequired, boundaryValue, findVariant, selectedSubsetPart, variantExample, variantKey, variantParts,
} from '#shared/personalizacja'
import type { BoundaryDraft, MediumId, SubjectSettings, Variant } from '#shared/personalizacja'
import { profiles } from '#shared/profiles'
import type { ProfileId } from '#shared/profiles'
import { normalizeLine } from '#shared/zasady'

export type Extent = '' | 'all' | 'part' | 'unknown'
export type Grouping = '' | 'same' | 'each'
export const boundaryTarget = 'subject-boundary'

export interface DraftSubject {
  narrower: boolean
  extraMedia: MediumId[]
  includeSource: boolean
  boundary: BoundaryDraft
  approval?: string
}

export interface ScopeLink {
  kind: ProfileId
  variant: string
  field: string
  target: string
  source: string
  manualBefore: string
  editedByHand: boolean
  review?: { value: string, replacement?: string }
}

export interface FormDraft {
  title: string
  version: string
  details: Record<string, string>
  shown: Record<string, boolean>
  extent: Extent
  detailed: boolean
  rows: DraftRow[]
  grouping: Grouping
  rowsVariant: string
  subjects: Record<string, DraftSubject>
  links: ScopeLink[]
  rowReviews: string[]
  notice: string
}

export function newSubject(variant?: Variant): DraftSubject {
  const mode = variantKey(variant) === 'film.clip' ? 'time' : variant?.anchor === 'identify' ? 'identity' : 'label'
  return {
    narrower: false, extraMedia: [], includeSource: false,
    boundary: { mode, value: '', confirmed: false },
  }
}

export function draftFor(kind: ProfileId): FormDraft {
  return {
    title: '', version: '', details: {}, shown: {}, extent: '', detailed: false, grouping: '',
    rows: profiles[kind].parts.map(({ id }) => ({ id, state: '' })),
    rowsVariant: '', subjects: {}, links: [], rowReviews: [], notice: '',
  }
}

export function exampleDraft(kind: ProfileId, variant?: Variant) {
  const profile = profiles[kind]
  const example = variant ? variantExample(variant) : profile.example
  const rows = variant ? variant.primaryParts.map<DraftRow>(({ id }) => ({
    id, state: example.included.includes(id) ? 'included' : example.excluded.includes(id) ? 'excluded' : 'absent',
  })) : exampleRows(profile)
  const setting = newSubject(variant)
  if (variant?.anchor === 'fragment') setting.boundary.value = variant.example
  if (variant && selectedSubsetPart(variant)) {
    setting.narrower = true
    setting.boundary.value = variant.example
  }
  return {
    name: example.name,
    draft: {
      ...draftFor(kind), title: example.title, version: example.version, details: { ...example.details }, rows,
      extent: 'part' as const, rowsVariant: variant?.value ?? '',
      subjects: { [variant?.value ?? '']: setting },
    },
  }
}

export function approvalKey(draft: FormDraft, variant: Variant | undefined, subject: DraftSubject) {
  const canonical = boundaryValue(variant, subject.boundary, draft.details.length).value
  return JSON.stringify([
    variant?.value ?? '', subject.narrower, subject.boundary.mode, canonical ?? normalizeLine(subject.boundary.value),
    subject.boundary.mode === 'identity' ? normalizeLine(draft.title) : '',
    subject.boundary.mode === 'identity' ? normalizeLine(draft.version) : '',
  ])
}

export function subjectForRequest(draft: FormDraft, variant: Variant | undefined, subject: DraftSubject): SubjectSettings {
  const needsBoundary = boundaryRequired(variant, subject.narrower)
  return {
    narrower: subject.narrower,
    extraMedia: draft.extent === 'all' && !draft.detailed ? subject.extraMedia : [],
    ...(subject.includeSource ? { includeSource: true } : {}),
    ...(needsBoundary ? { boundary: { ...subject.boundary, confirmed: subject.approval === approvalKey(draft, variant, subject) } } : {}),
  }
}

function joinedQualifier(manual: string, sources: string[]) {
  return [...new Set([normalizeLine(manual), ...sources].filter(Boolean))].join('; ')
}

export function rowQualifier(draft: FormDraft, row: DraftRow) {
  return joinedQualifier(row.qualifier ?? '', draft.links.filter(link =>
    link.target === row.id && !link.editedByHand && !link.review).map(link => link.source))
}

export function editQualifier(draft: FormDraft, row: DraftRow, value: string) {
  const links = draft.links.filter(link => link.target === row.id)
  if (!links.length) {
    row.qualifier = value
    return
  }
  const manual = links[0]!.manualBefore
  const restored = normalizeLine(value) === joinedQualifier(manual, links.map(link => link.source))
  row.qualifier = restored ? manual : value
  for (const link of links) link.editedByHand = !restored
}

export function addScopeLink(draft: FormDraft, kind: ProfileId, variant: Variant | undefined, field: string, target: string) {
  const source = normalizeLine(draft.details[field] ?? '')
  if (!source) return
  const row = draft.rows.find(row => row.id === target)
  const subject = draft.subjects[variant?.value ?? '']
  const current = draft.links.find(link => link.field === field && link.target === target)
  if (current?.review || (current?.source === source && current.variant === (variant?.value ?? ''))) return
  const related = draft.links.find(link => link.target === target)
  const manualBefore = related?.manualBefore ?? (target === boundaryTarget ? subject?.boundary.value : row?.qualifier) ?? ''
  draft.links = draft.links.filter(link => link !== current)
  draft.links.push({ kind, variant: variant?.value ?? '', field, source, target, manualBefore, editedByHand: false })
  if (target === boundaryTarget && subject) {
    subject.boundary.value = source
    subject.approval = undefined
  }
}

function syncLinks(draft: FormDraft, kind: ProfileId, value: string, details: Record<string, string>) {
  const updated: ScopeLink[] = []
  for (const link of draft.links) {
    const source = normalizeLine(details[link.field] ?? '')
    const sameOrigin = link.kind === kind && link.variant === value
    if (sameOrigin && source === link.source && !link.review) {
      updated.push(link)
      continue
    }
    if (sameOrigin && source === link.source && link.review) {
      updated.push({ ...link, review: undefined })
      continue
    }
    const currentText = link.target === boundaryTarget ? draft.subjects[link.variant]?.boundary.value
      : draft.rows.find(row => row.id === link.target)?.qualifier
    const replacement = sameOrigin && source && !link.editedByHand ? source : undefined
    if (link.editedByHand || replacement) {
      updated.push({ ...link, review: { value: link.review?.value ?? currentText ?? link.source, replacement } })
    } else {
      draft.notice = kind === 'photo' && value === 'single' && link.field === 'frames'
        ? 'Usunęliśmy numery serii z zakresu, ponieważ podpisujesz jedno zdjęcie.'
        : 'Usunęliśmy przeniesione oznaczenie, ponieważ zmieniło się pole źródłowe.'
      if (link.target === boundaryTarget) {
        const subject = draft.subjects[link.variant]
        if (subject) {
          subject.boundary.value = link.manualBefore
          subject.approval = undefined
        }
      }
    }
  }
  draft.links = updated
}

export function syncRows(draft: FormDraft, kind: ProfileId, variant: Variant | undefined, includeSource: boolean) {
  const previous = findVariant(kind, draft.rowsVariant)
  const primaryIds = new Set(variantParts(kind, previous, true).primary.map(part => part.id))
  const { primary, extras } = variantParts(kind, variant, includeSource)
  const allowed = new Set([...primary, ...extras].map(part => part.id))
  const old = new Map(draft.rows.map(row => [row.id, row]))
  const next = primary.map(({ id }) => {
    const row = old.get(id)
    old.delete(id)
    return row ?? { id, state: '' as const }
  })
  const reviews = new Set(draft.rowReviews)
  const changed = draft.rowsVariant !== (variant?.value ?? '')
  for (const row of old.values()) {
    const exists = row.state === 'included' || row.state === 'excluded'
    if ((changed && primaryIds.has(row.id)) || !allowed.has(row.id) && !isCustomPart(row.id)) {
      if (!exists) continue
      reviews.add(row.id)
    }
    next.push(row)
  }
  draft.rows = next
  draft.rowsVariant = variant?.value ?? ''
  draft.rowReviews = [...reviews].filter(id => next.some(row => row.id === id))
}

export function acceptDetails(draft: FormDraft, kind: ProfileId, variant: Variant | undefined, details: Record<string, string>, shown: string[]) {
  const value = variant?.value ?? ''
  const changed = value !== draft.rowsVariant
  syncLinks(draft, kind, value, details)
  if (changed) {
    const subject = draft.subjects[value] ?? newSubject(variant)
    draft.subjects = { [value]: subject }
    syncRows(draft, kind, variant, subject.includeSource)
  }
  draft.details = details
  draft.shown = Object.fromEntries(shown.map(id => [id, true]))
}

export function resolveLink(draft: FormDraft, link: ScopeLink, action: 'update' | 'keep' | 'remove') {
  const row = draft.rows.find(row => row.id === link.target)
  const subject = draft.subjects[draft.rowsVariant]
  if (action === 'update' && link.review?.replacement) {
    link.source = link.review.replacement
    link.review = undefined
    if (link.target === boundaryTarget && subject) {
      subject.boundary.value = link.source
      subject.approval = undefined
    }
    return
  }
  if (link.target === boundaryTarget && subject) {
    subject.boundary.value = action === 'keep' ? link.review?.value ?? '' : link.manualBefore
    subject.approval = undefined
  } else if (row && action === 'remove' && link.editedByHand) {
    row.qualifier = link.manualBefore
  }
  draft.links = draft.links.filter(item => item !== link)
}

export function removeScopeRow(draft: FormDraft, id: string) {
  draft.rows = draft.rows.filter(row => row.id !== id)
  draft.links = draft.links.filter(link => link.target !== id)
  draft.rowReviews = draft.rowReviews.filter(row => row !== id)
}

export function requestRows(draft: FormDraft) {
  if (draft.extent !== 'part' && !(draft.extent === 'all' && draft.detailed)) return []
  return draft.rows.map((row): ScopeRow | DraftRow => {
    const state = draft.extent === 'all' && row.state === 'excluded' ? '' : row.state
    const qualifier = rowQualifier(draft, row)
    const label = normalizeLine(row.label ?? '')
    return {
      id: row.id, state,
      ...(state && state !== 'absent' && qualifier ? { qualifier } : {}),
      ...(isCustomPart(row.id) && label ? { label } : {}),
      ...(state === 'included' && row.context ? { context: row.context } : {}),
      ...(state === 'included' && row.media?.length ? { media: [...row.media] } : {}),
    }
  })
}
