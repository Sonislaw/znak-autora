<script setup lang="ts">
import { numberSchema } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import {
  evaluateScope, formWorkSchema, isCustomPart, normalizeLine, personalizedDataSchema, processGroups,
  publicScope, publishableDetail,
} from '#shared/formularz'
import type { DraftRow, FormWork, GroupAnswers } from '#shared/formularz'
import {
  PERSONALIZED_PROFILE_VERSION, boundaryRequired, boundaryValue, emphasizedFields, fieldsForVariant,
  findVariant, selectedVariant, variantExample, variantHeading, variantKey, variantParts, variantSelector,
  variantWorkFields, variantsFor,
} from '#shared/personalizacja'
import type { BoundaryDraft, Variant } from '#shared/personalizacja'
import { FORM_SCHEMA_VERSION, newProfileIds, profileByKind, profiles } from '#shared/profiles'
import type { ProfileId } from '#shared/profiles'
import { confirmationText, RULES_VERSION, statement } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage, saveUnconfirmed } from '~/utils/komunikaty'
import {
  acceptDetails, addScopeLink, approvalKey, boundaryTarget, draftFor, editQualifier, exampleDraft,
  newSubject, removeScopeRow, requestRows, resolveLink, rowQualifier, subjectForRequest, syncRows,
} from '~/utils/szkic-formularza'
import type { DraftSubject, FormDraft } from '~/utils/szkic-formularza'

definePageMeta({ key: route => route.fullPath })

const route = useRoute()
const { availability, retryAvailability } = useDostepnosc()
const { data: session, refresh: refreshSession } = await useKonto()
const correction = numberSchema.safeParse(route.query.korekta).data
const old = shallowRef<Declaration>()
const correctionError = ref('')
if (correction) {
  const { data } = await useFetch<{ entry: Declaration }>(`/api/deklaracje/${correction}`)
  old.value = data.value?.entry
  if (!old.value) correctionError.value = 'Nie udało się odczytać deklaracji do korekty.'
}
const correctedKind = old.value && profileByKind.get(old.value.kind)
const retiredKind = correctedKind && !newProfileIds.includes(correctedKind) ? correctedKind : undefined
if (retiredKind && !session.value?.signedIn) {
  correctionError.value = 'Otwórz korektę z listy swoich deklaracji po zalogowaniu.'
}
const formKinds = retiredKind && !correctionError.value ? [...newProfileIds, retiredKind] : newProfileIds

const steps = ['work', 'scope', 'process', 'preview'] as const
const stages = ['work', 'process', 'preview'] as const
type Step = typeof steps[number]
type CheckedStep = 'work' | 'scope'
type FormState = {
  selected: ProfileId | ''
  name: string
  drafts: Partial<Record<ProfileId, FormDraft>>
  step: Step
  beforeProcess: 'work' | 'scope'
  work: FormWork | null
  answers: GroupAnswers
  group: string
  workChanged: boolean
  attempt?: string
  issued?: Declaration
}
type ErrorItem = { id: string, message: string }
type Issue = { path: PropertyKey[], message: string }

function initialState(entry?: Declaration): FormState {
  const kind = entry && profileByKind.get(entry.kind)
  const state: FormState = {
    selected: kind || '', name: entry?.name ?? '', drafts: {},
    step: 'work', beforeProcess: 'work', work: null, answers: {}, group: '', workChanged: false,
  }
  if (!entry || !kind) return state
  const draft = draftFor(kind)
  state.drafts[kind] = draft
  draft.title = entry.title
  draft.version = entry.version
  if (entry.extent === 'all') draft.extent = 'all'
  if (!entry.snapshot) return state
  const { snapshot } = entry
  const savedSubject = snapshot.subject
  const variant = findVariant(kind, savedSubject?.variant)
  if (variant) {
    draft.details[variant.selector] = variant.value
    const restored = newSubject(variant)
    restored.includeSource = kind === 'subtitles' && [...snapshot.included, ...snapshot.excluded].some(part => part.id === 'source')
    if (savedSubject?.mode && savedSubject.marker !== undefined) {
      restored.boundary.mode = savedSubject.mode
      restored.boundary.value = savedSubject.marker
      restored.narrower = Boolean(savedSubject.narrower)
    }
    draft.subjects[variant.value] = restored
    syncRows(draft, kind, variant, restored.includeSource)
  }
  draft.extent = entry.extent
  draft.detailed = entry.snapshot.included.length > 0
  for (const [parts, rowState] of [[entry.snapshot.included, 'included'], [entry.snapshot.excluded, 'excluded']] as const) {
    for (const part of parts) {
      const row = draft.rows.find(row => row.id === part.id)
      if (row) Object.assign(row, { state: rowState, qualifier: part.qualifier })
      else if (isCustomPart(part.id)) draft.rows.push({ ...part, state: rowState })
      else if (variant && variantParts(kind, variant, true).extras.some(candidate => candidate.id === part.id)) {
        draft.rows.push({ id: part.id, qualifier: part.qualifier, state: rowState })
      }
    }
  }
  for (const detail of entry.snapshot.details) {
    const field = fieldsForVariant(kind, draft.details, Boolean(variant)).find(field => field.id === detail.id)
    if (!field) continue
    const value = field.type === 'select' ? field.options.find(option => option.label === detail.value)?.id : detail.value
    if (value) {
      draft.details[field.id] = value
      if (publishableDetail(kind, field.id, true)) draft.shown[field.id] = true
    }
  }
  return state
}

const state = useState<FormState>(`formularz:profile:${correction ?? 'nowy'}`, () => initialState(correctionError.value ? undefined : old.value))
const wizard = copy.wizard
const heading = ref<HTMLElement>()
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const checked = ref<CheckedStep>()
const detailsOpen = ref(false)
const replaceExample = ref<{ kind: ProfileId, variant?: Variant }>()
const exampleMessage = ref('')
const rangeField = ref('')
const confirmed = ref(false)
const busy = ref(false)
const issueError = ref('')
const retrySave = ref(false)
const kindChoice = computed<ProfileId | ''>({
  get: () => state.value.selected,
  set: (kind) => { if (kind) selectKind(kind) },
})
const profile = computed(() => state.value.selected ? profiles[state.value.selected] : undefined)
const draft = computed(() => state.value.selected ? state.value.drafts[state.value.selected] : undefined)
const publicPreview = computed(() => availability.value.publish)
const pageTitle = computed(() => correction ? copy.account.correct : publicPreview.value ? copy.work.titleLive : copy.work.titleDemo)
const intro = computed(() => availability.value.demo ? copy.work.introDemo
  : publicPreview.value ? copy.work.introLive : copy.availability.issueOffline)
useSeoMeta({ title: () => `${pageTitle.value} | Znak Autora` })

const variant = computed(() => state.value.selected && draft.value ? selectedVariant(state.value.selected, draft.value.details) : undefined)
const selector = computed(() => {
  const kind = state.value.selected
  return kind ? profiles[kind].fields.find(field => field.id === variantSelector(kind)) : undefined
})
const subject = computed(() => draft.value?.subjects[variant.value?.value ?? ''] ?? newSubject(variant.value))
const hasFragment = computed(() => variant.value?.anchor === 'fragment')
const activeFields = computed(() => state.value.selected && draft.value ? fieldsForVariant(state.value.selected, draft.value.details, true) : [])
const requiredFields = computed(() => activeFields.value.filter(field => field.required))
const optionalFields = computed(() => {
  const fields = activeFields.value.filter(field => field.id !== selector.value?.id && !field.required)
  const emphasized = emphasizedFields(variant.value)
  return [...fields.filter(field => emphasized.includes(field.id)), ...fields.filter(field => !emphasized.includes(field.id))]
})
const visibleDetails = computed(() => Object.fromEntries(activeFields.value.flatMap(({ id }) => {
  const value = normalizeLine(draft.value?.details[id] ?? '')
  return value ? [[id, value]] : []
})))
const rangeValue = computed(() => visibleDetails.value[rangeField.value])
const publicFields = computed(() => activeFields.value.filter(field => !field.required && state.value.selected
  && publishableDetail(state.value.selected, field.id, true) && visibleDetails.value[field.id]))

const dataInput = computed(() => ({
  kind: state.value.selected,
  name: state.value.name,
  title: draft.value?.title ?? '',
  version: draft.value?.version ?? '',
  details: visibleDetails.value,
  showDetails: publicFields.value.filter(field => draft.value?.shown[field.id]).map(field => field.id),
}))
const parsedData = computed(() => personalizedDataSchema.safeParse(dataInput.value))
const fragmentError = computed(() => hasFragment.value
  ? boundaryValue(variant.value, subject.value.boundary, dataInput.value.details.length) : undefined)

const rowsDraft = computed(() => draft.value ? requestRows(draft.value) : [])
const scopeCatalog = computed(() => state.value.selected
  ? variantParts(state.value.selected, variant.value, subject.value.includeSource) : undefined)
const linkedReviews = computed(() => draft.value?.links.filter(link => link.review) ?? [])

const parsedWork = computed(() => formWorkSchema.safeParse({
  schemaVersion: FORM_SCHEMA_VERSION, profileVersion: PERSONALIZED_PROFILE_VERSION, rulesVersion: RULES_VERSION,
  ...dataInput.value,
  extent: draft.value?.extent,
  rows: rowsDraft.value,
  grouping: rowsDraft.value.filter(row => row.state === 'included').length > 1 ? draft.value?.grouping : 'same',
  subject: draft.value ? subjectForRequest(draft.value, variant.value, subject.value) : undefined,
}))
const scopeReviewNeeded = computed(() => linkedReviews.value.length || draft.value?.rowReviews.length)
const subjectConfirmed = computed(() => draft.value && subject.value.approval === approvalKey(draft.value, variant.value, subject.value))
const oldPartialWithoutSnapshot = computed(() => old.value?.extent === 'part' && !old.value.snapshot)
const needsScope = computed(() => Boolean(draft.value && (
  draft.value.extent === 'part' || draft.value.extent === 'unknown' || draft.value.detailed || scopeReviewNeeded.value
  || boundaryRequired(variant.value, subject.value.narrower) || (oldPartialWithoutSnapshot.value && !draft.value.extent)
)))

function errorItems(issues: Issue[], step: CheckedStep): ErrorItem[] {
  return issues.map(({ path, message }) => {
    const [root, key, field] = path.map(String)
    if (step === 'work') {
      const id = root === 'details' ? `detail-${key}` : root === 'showDetails' ? `show-${key}` : `work-${root}`
      return { id, message }
    }
    if (root === 'subject') return { id: 'scope-boundary', message }
    const row = root === 'rows' && key ? rowsDraft.value[Number(key)] : undefined
    return { id: row ? `part-${row.id}-${field === 'id' ? 'state' : field}` : `scope-${root}`, message }
  })
}

const errors = computed(() => {
  if (checked.value === 'work' && !state.value.selected) return [{ id: 'work-kind', message: copy.validation.kind }]
  if (checked.value === 'work') {
    const errors = parsedData.value.success ? [] : errorItems(parsedData.value.error.issues, 'work')
    const boundary = fragmentError.value
    if (boundary?.error) {
      const id = 'durationError' in boundary && boundary.durationError ? 'detail-length' : 'fragment-value'
      errors.push({ id, message: boundary.error })
    }
    return errors
  }
  if (checked.value === 'scope') {
    const errors = parsedWork.value.success ? [] : errorItems(parsedWork.value.error.issues, 'scope')
    if (scopeReviewNeeded.value) errors.unshift({ id: 'scope-review', message: 'Sprawdź pozycje pozostałe po zmianie danych.' })
    return errors
  }
  return []
})
const fieldErrors = computed(() => Object.fromEntries([...errors.value].reverse().map(({ id, message }) => [id, message])))
const groups = computed(() => state.value.work ? processGroups(state.value.work) : [])
const evaluation = computed(() => evaluateScope(groups.value, state.value.answers))
const decision = computed(() => evaluation.value.decision)
const compactProcess = computed(() => {
  const work = state.value.work
  return Boolean(work && work.extent === 'all' && !work.rows.length && !work.subject?.boundary
    && !work.subject?.includeSource && !work.subject?.extraMedia.length)
})

const preview = computed<Declaration | undefined>(() => {
  const { work } = state.value
  if (!work || decision.value?.type !== 'pass') return
  const publicWork = publicScope(work, evaluation.value)
  return {
    ...publicWork, number: 'PODGLĄD', tasks: decision.value.tasks, signature: decision.value.label,
    statement: statement(publicWork, decision.value.tasks), confirmation: confirmationText,
    rulesVersion: RULES_VERSION, issuedAt: '', status: 'active', replacement: null, demo: true,
  }
})

function invalidatePreview(resetAttempt = false) {
  confirmed.value = false
  issueError.value = ''
  retrySave.value = false
  if (resetAttempt) state.value.attempt = undefined
}

watch(publicPreview, enabled => { if (!enabled) confirmed.value = false })
watch(() => [state.value.selected, state.value.name, draft.value], () => invalidatePreview(), { deep: true, flush: 'sync' })
watch(() => state.value.answers, () => {
  state.value.workChanged = false
  invalidatePreview(true)
})

function selectKind(kind: ProfileId) {
  if (!formKinds.includes(kind)) return
  if (!state.value.drafts[kind]) state.value.drafts[kind] = draftFor(kind)
  if (state.value.selected !== kind) detailsOpen.value = false
  state.value.selected = kind
  checked.value = undefined
  replaceExample.value = undefined
  exampleMessage.value = ''
  rangeField.value = ''
}

function updateSubject(next: DraftSubject) {
  const kind = state.value.selected
  if (!kind || !draft.value) return
  const value = variant.value?.value ?? ''
  const link = draft.value.links.find(link => link.target === boundaryTarget && link.variant === value)
  if (link && normalizeLine(next.boundary.value) !== normalizeLine(subject.value.boundary.value)) {
    link.editedByHand = normalizeLine(next.boundary.value) !== link.source
  }
  if (next.includeSource !== subject.value.includeSource) syncRows(draft.value, kind, variant.value, next.includeSource)
  draft.value.subjects[value] = next
}

function updateBoundary(next: BoundaryDraft) {
  updateSubject({ ...subject.value, boundary: next })
}

function approveSubject(approved: boolean) {
  if (!draft.value) return
  updateSubject({ ...subject.value, approval: approved ? approvalKey(draft.value, variant.value, subject.value) : undefined })
}

function transfer(target: string) {
  const kind = state.value.selected
  if (!kind || !draft.value || !rangeField.value || !rangeValue.value) return
  if (target === boundaryTarget) {
    updateSubject({ ...subject.value, narrower: variant.value?.anchor !== 'identify',
      boundary: { mode: 'label', value: subject.value.boundary.value, confirmed: false } })
  }
  addScopeLink(draft.value, kind, variant.value, rangeField.value, target)
  nextTick(() => focusField(target === boundaryTarget ? 'scope-boundary-value' : `part-${target}-qualifier`))
}

function labelOfReviewedRow(rowId: string) {
  const current = scopeCatalog.value
  return [...current?.primary ?? [], ...current?.extras ?? []].find(part => part.id === rowId)?.label
    ?? profile.value?.parts.find(part => part.id === rowId)?.label
    ?? (state.value.selected ? variantsFor(state.value.selected).flatMap(item => item.primaryParts).find(part => part.id === rowId)?.label : undefined)
    ?? rowId
}

function keepReviewedRow(id: string) {
  const data = draft.value
  const row = data?.rows.find(row => row.id === id)
  if (!data || !row) return
  if (![...scopeCatalog.value?.primary ?? [], ...scopeCatalog.value?.extras ?? []].some(part => part.id === id)) {
    const label = labelOfReviewedRow(id)
    row.id = `custom-${crypto.randomUUID()}`
    row.label = label
    for (const link of data.links.filter(link => link.target === id)) link.target = row.id
  }
  data.rowReviews = data.rowReviews.filter(rowId => rowId !== id)
}

function chooseRangeField(id: string) {
  rangeField.value = id
  void go('scope')
}

function canTransfer(id: string) {
  return state.value.selected && publishableDetail(state.value.selected, id, true)
}

function editRowQualifier(row: DraftRow, value: string) {
  if (draft.value) editQualifier(draft.value, row, value)
}

function focusField(id: string) {
  const element = document.getElementById(id)
  if (!element) {
    heading.value?.focus()
    return
  }
  for (let details = element.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
    details.open = true
  }
  element.focus()
}

async function invalid(step: CheckedStep) {
  state.value.step = step
  checked.value = step
  await nextTick()
  if (errors.value[0]) focusField(errors.value[0].id)
}

async function go(next: Step, acceptWhole = false) {
  const form = state.value
  if (!mounted.value || busy.value || form.issued || next === form.step) return
  invalidatePreview()
  if (steps.indexOf(next) > steps.indexOf(form.step)) {
    if (form.step === 'work') {
      const kind = form.selected
      const current = draft.value
      const data = parsedData.value
      if (!kind || !current || !data.success || fragmentError.value?.error) return invalid('work')
      acceptDetails(current, kind, variant.value, data.data.details, data.data.showDetails)
      if (acceptWhole && !current.extent) current.extent = 'all'
      form.drafts = { [kind]: current }
    }
    if (next === 'process' || next === 'preview') {
      const parsed = parsedWork.value
      if (scopeReviewNeeded.value || !parsed.success) return invalid('scope')
      const work = parsed.data
      const comparable = ({ showDetails: _, ...data }: FormWork) => JSON.stringify(data)
      const changed = form.work !== null && comparable(form.work) !== comparable(work)
      if (changed) {
        const answered = Object.values(form.answers).some(answer => Boolean(answer.known))
        form.answers = {}
        await nextTick()
        form.workChanged = answered
        form.group = ''
      }
      if (form.work && JSON.stringify(form.work) !== JSON.stringify(work)) invalidatePreview(true)
      form.work = work
      if (form.step === 'work' || form.step === 'scope') {
        form.beforeProcess = form.step === 'scope' || !compactProcess.value ? 'scope' : 'work'
      }
      if (next === 'preview' && evaluation.value.decision?.type !== 'pass') next = 'process'
    }
  }
  checked.value = undefined
  replaceExample.value = undefined
  form.step = next
  await nextTick()
  heading.value?.focus()
}

function useExample(kind: ProfileId, variant?: Variant) {
  selectKind(kind)
  const example = exampleDraft(kind, variant)
  state.value.name = example.name
  state.value.drafts[kind] = example.draft
  replaceExample.value = undefined
  exampleMessage.value = 'Wstawiono dane i zakres przykładu. Użycie AI określisz samodzielnie.'
}

function requestExample(kind: ProfileId, variant?: Variant) {
  const data = draft.value
  if (state.value.name || (data && (data.title || data.version || data.extent || Object.keys(data.details).some(id => id !== selector.value?.id)))) {
    replaceExample.value = { kind, variant }
    nextTick(() => document.getElementById('example-cancel')?.focus())
  } else useExample(kind, variant)
}

function cancelExample() {
  replaceExample.value = undefined
  document.getElementById('form-example')?.focus()
}

async function startOver() {
  state.value = initialState()
  checked.value = undefined
  detailsOpen.value = false
  exampleMessage.value = ''
  replaceExample.value = undefined
  rangeField.value = ''
  invalidatePreview(true)
  if (correction) {
    clearNuxtState('formularz:profile:nowy')
    await navigateTo('/utworz')
    return
  }
  await nextTick()
  heading.value?.focus()
}

async function issue() {
  const form = state.value
  if (busy.value || !confirmed.value || decision.value?.type !== 'pass' || !form.work) return
  if (!publicPreview.value || !session.value?.signedIn || !session.value.registryEnabled || correctionError.value) return
  busy.value = true
  issueError.value = ''
  form.attempt ??= crypto.randomUUID()
  try {
    const result = await $fetch<{ entry: Declaration }>('/api/deklaracje', {
      method: 'POST',
      body: { form: form.work, answers: form.answers, confirmed: true, attempt: form.attempt, replaces: correction },
    })
    form.issued = result.entry
    await nextTick()
    heading.value?.focus()
  } catch (problem) {
    retrySave.value = saveUnconfirmed(problem)
    issueError.value = retrySave.value ? copy.account.saveUnknown
      : errorMessage(problem, 'Nie udało się opublikować deklaracji.')
    await Promise.all([refreshSession(), retryAvailability()])
  } finally {
    busy.value = false
  }
}

const headings = { work: wizard.data, scope: wizard.scope, process: wizard.process, preview: wizard.preview }
const currentStage = computed(() => state.value.step === 'scope' ? 'work' : state.value.step)
function canVisit(step: typeof stages[number]) {
  if (step === 'work') return true
  if (step === 'process') return Boolean(state.value.work)
  return Boolean(preview.value)
}
const workLabels = computed(() => variant.value ? variantWorkFields(variant.value) : profile.value)
const sample = computed(() => variant.value ? variantExample(variant.value) : undefined)
const fields = computed(() => [
  { id: 'title', label: workLabels.value?.title, value: draft.value?.title, hint: sample.value?.title ?? profile.value?.titleHint },
  { id: 'version', label: workLabels.value?.version, value: draft.value?.version, hint: sample.value?.version ?? profile.value?.versionHint },
  { id: 'name', label: wizard.name, value: state.value.name, hint: 'Anna Wydma' },
] as const)

function setWorkField(field: typeof fields.value[number]['id'], value: string) {
  if (field === 'name') state.value.name = value
  else if (draft.value) draft.value[field] = value
}
</script>

<template>
  <section class="wrap grid gap-5 py-5 sm:py-10 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.1fr)] lg:gap-8">
    <aside class="min-w-0">
      <h1 class="font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{{ pageTitle }}</h1>
      <template v-if="correction">
        <p class="muted mt-2">Korekta wpisu <NuxtLink :to="`/d/${correction}`" class="text-link">{{ correction }}</NuxtLink>.</p>
        <p class="muted mt-2 text-sm">{{ copy.account.correctHelp }}</p>
      </template>
      <p v-else class="muted mt-2 max-w-sm text-sm">{{ intro }}</p>
      <ol class="mt-3 flex flex-wrap gap-1" aria-label="Kroki formularza">
        <li v-for="(step, index) in stages" :key="step" :aria-current="step === currentStage ? 'step' : undefined">
          <button v-if="step !== state.step && canVisit(step) && !state.issued" type="button" class="step-item step-link"
            :class="{ 'step-current': step === currentStage }" :disabled="busy" @click="go(step)">
            {{ wizard.steps[index] }}
          </button>
          <div v-else class="step-item" :class="{ 'step-current': step === currentStage }">
            {{ wizard.steps[index] }}
          </div>
        </li>
      </ol>
      <UButton v-if="state.step === 'scope' || state.step === 'process'" type="button" class="mt-2" variant="ghost" size="sm"
        @click="startOver">{{ copy.statement.again }}</UButton>
    </aside>

    <div class="paper min-w-0">
      <UAlert v-if="correctionError" color="error" class="mb-5" :title="correctionError" />
      <div class="flow">
        <header class="space-y-2">
          <h2 ref="heading" tabindex="-1" class="section-title text-2xl">
            {{ state.issued ? copy.statement.published : state.step === 'work' && variant ? variantHeading(variant) : headings[state.step] }}
          </h2>
        </header>
        <div v-if="errors.length" class="rounded-lg border border-error p-3 text-sm text-error" role="alert">
          <strong>Sprawdź zaznaczone pola</strong>
          <ul class="mt-2 list-disc space-y-1 ps-4">
            <li v-for="(error, index) in errors" :key="index">
              <a :href="`#${error.id}`" class="underline" @click.prevent="focusField(error.id)">{{ error.message }}</a>
            </li>
          </ul>
        </div>
        <div v-if="replaceExample" class="space-y-2 rounded-lg border border-default p-3 text-sm">
          <p>Czy zastąpić wpisane dane i zakres przykładem?</p>
          <div class="flex flex-wrap gap-2">
            <UButton type="button" @click="useExample(replaceExample!.kind, replaceExample!.variant)">Zastąp przykładem</UButton>
            <UButton id="example-cancel" type="button" variant="outline" @click="cancelExample">Anuluj</UButton>
          </div>
        </div>
        <p v-if="exampleMessage && state.step === 'work'" class="muted text-sm" role="status">{{ exampleMessage }}</p>

        <form v-if="state.step === 'work'" class="space-y-4" novalidate @submit.prevent="go(needsScope ? 'scope' : 'process', !needsScope)">
          <div class="field">
            <label for="work-kind">{{ wizard.kindLabel }}</label>
            <select id="work-kind" v-model="kindChoice" class="native-select w-full min-w-0" required :disabled="!mounted"
              :aria-invalid="Boolean(fieldErrors['work-kind'])" :aria-describedby="fieldErrors['work-kind'] ? 'kind-error' : undefined">
              <option value="" disabled>Wybierz rodzaj pracy</option>
              <option v-for="kind in formKinds" :key="kind" :value="kind">
                {{ profiles[kind].kind }}{{ kind === retiredKind ? ' · korekta wpisu' : '' }}
              </option>
            </select>
            <p v-if="fieldErrors['work-kind']" id="kind-error" class="text-sm font-normal text-error">{{ fieldErrors['work-kind'] }}</p>
          </div>

          <template v-if="draft">
            <PoleProfilu v-for="field in requiredFields" :key="field.id" v-model="draft.details[field.id]"
              :field="field" :error="fieldErrors[`detail-${field.id}`]" />
            <div class="grid gap-3 sm:grid-cols-2">
              <UFormField v-for="field in fields" :key="field.id" :label="field.label" :name="field.id"
                :class="{ 'sm:col-span-2': field.id === 'title' }" :error="fieldErrors[`work-${field.id}`]" required>
                <UInput :id="`work-${field.id}`" :model-value="field.value" :placeholder="field.hint ? 'Np. ' + field.hint : undefined" class="w-full"
                  required @update:model-value="setWorkField(field.id, String($event ?? ''))" />
              </UFormField>
            </div>
            <p v-if="publicPreview" class="muted text-sm">{{ copy.work.descriptionLive }}</p>

            <details id="work-details" class="space-y-3 rounded-lg border border-default px-3 py-2" :open="detailsOpen"
              @toggle="detailsOpen = ($event.currentTarget as HTMLDetailsElement).open">
              <summary class="cursor-pointer text-sm font-bold">
                <span>{{ wizard.details }}</span><span v-if="variant" class="muted font-normal"> · {{ variant.variantLabel }}</span>
              </summary>
              <PoleProfilu v-if="selector" v-model="draft.details[selector.id]" :field="selector" general-option
                :error="fieldErrors[`detail-${selector.id}`]" />
              <p v-if="variant" class="muted text-sm [overflow-wrap:anywhere]">{{ variant.fieldLabel }} · np. „{{ variant.example }}”.</p>
              <div v-if="optionalFields.length" class="grid gap-3 sm:grid-cols-2">
                <PoleProfilu v-for="field in optionalFields" :key="field.id" v-model="draft.details[field.id]"
                  :field="field" :error="fieldErrors[`detail-${field.id}`]" :can-transfer="Boolean(canTransfer(field.id))"
                  @add-to-scope="chooseRangeField(field.id)" />
              </div>
              <details v-if="publicFields.length" class="space-y-3 text-sm">
                <summary class="cursor-pointer font-bold">Co pokażesz we wpisie?</summary>
                <p class="muted">Zaznacz dodatkowe wartości, które chcesz pokazać odbiorcom.</p>
                <div class="grid gap-2 sm:grid-cols-2">
                  <label v-for="field in publicFields" :key="field.id" class="form-choice text-sm">
                    <input :id="`show-${field.id}`" v-model="draft.shown[field.id]" type="checkbox" :aria-label="`Pokaż we wpisie · ${field.label}`">
                    <span>{{ field.label }}</span>
                  </label>
                </div>
              </details>
            </details>
          </template>

          <fieldset v-if="hasFragment" class="space-y-3 rounded-lg border border-default p-3">
            <legend class="px-1 text-sm font-bold">{{ variantKey(variant) === 'film.clip' ? 'Granice fragmentu filmu' : 'Które kwestie podpisujesz?' }}</legend>
            <div class="flex flex-wrap gap-2">
              <label class="form-choice text-sm">
                <input type="radio" name="fragment-method" :checked="subject.boundary.mode === 'time'"
                  @change="updateBoundary({ mode: 'time', value: '', confirmed: false })"><span>Od–do</span>
              </label>
              <label class="form-choice text-sm">
                <input type="radio" name="fragment-method" :checked="subject.boundary.mode !== 'time'"
                  @change="updateBoundary({ mode: variantKey(variant) === 'film.clip' ? 'scene' : 'label', value: '', confirmed: false })">
                <span>{{ variantKey(variant) === 'film.clip' ? 'Numer albo nazwa sceny' : 'Numery lub nazwa kwestii' }}</span>
              </label>
            </div>
            <UFormField :label="subject.boundary.mode === 'time' ? 'Przedział czasowy'
              : subject.boundary.mode === 'scene' ? 'Oznaczenie sceny' : 'Oznaczenie kwestii'"
              :error="fieldErrors['fragment-value']" required>
              <UInput id="fragment-value" :model-value="subject.boundary.value" class="w-full"
                :placeholder="subject.boundary.mode === 'time' ? '00:02:15–00:03:20' : subject.boundary.mode === 'scene' ? 'Np. 7 · powrót do portu' : 'Np. kwestie 31–48'"
                @update:model-value="updateBoundary({ ...subject.boundary, value: String($event ?? '') })" />
            </UFormField>
            <p v-if="fragmentError?.value" class="muted text-sm [overflow-wrap:anywhere]">
              {{ variant?.subject }} · {{ fragmentError.value }}. Ten opis będzie widoczny na znaku po potwierdzeniu zakresu.
            </p>
            <UButton v-if="fragmentError?.value" type="button" size="sm" variant="ghost" @click="go('scope')">Dodaj do zakresu</UButton>
          </fieldset>

          <div class="grid gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
            <div class="flex flex-wrap items-center gap-2">
              <UButton v-if="state.selected" id="form-example" type="button" variant="ghost" size="sm"
                @click="requestExample(state.selected, variant)">{{ variant ? wizard.variantExample : wizard.fill }}</UButton>
              <UButton v-else-if="availability.demo" id="form-example" type="button" variant="outline" :disabled="!mounted"
                @click="requestExample('book')">{{ copy.extra.fill }}</UButton>
              <UButton v-if="draft && !needsScope" type="button" variant="ghost" size="sm" :disabled="Boolean(correctionError)" @click="go('scope')">
                {{ wizard.nextData }}
              </UButton>
            </div>
            <UButton v-if="draft" type="submit" trailing-icon="i-lucide-arrow-right" class="justify-center sm:ms-auto"
              :disabled="!mounted || Boolean(correctionError)">
              {{ needsScope ? wizard.nextData : wizard.nextWhole }}
            </UButton>
          </div>
        </form>

        <form v-else-if="state.step === 'scope' && draft && profile" class="flow" novalidate @submit.prevent="go('process')">
          <div v-if="oldPartialWithoutSnapshot && old" class="rounded-lg border border-default p-3 text-sm [overflow-wrap:anywhere]">
            <h3 class="font-bold">Zakres wcześniejszego wpisu</h3>
            <p class="mt-1">{{ copy.statement.scope }} · {{ old.scope }}</p>
            <p>{{ copy.statement.exclude }} · {{ old.exclude }}</p>
            <p class="muted mt-2">Rozpisz teraz części pracy i wybierz, które obejmie korekta.</p>
          </div>
          <PrzedmiotDeklaracji v-if="state.selected" :model-value="subject" :variant="variant" :kind="state.selected" :title="draft.title"
            :version="draft.version" :details="visibleDetails" :extent="draft.extent" :detailed="draft.detailed"
            :approved="Boolean(subjectConfirmed)" :error="fieldErrors['scope-boundary']"
            @update:model-value="updateSubject" @approve="approveSubject" @edit="go('work')" />
          <p v-if="draft.notice" class="muted text-sm" role="status">{{ draft.notice }}</p>
          <section v-if="scopeReviewNeeded" id="scope-review" tabindex="-1" class="space-y-3 rounded-lg border border-default p-3 text-sm">
            <h3 class="font-bold">Sprawdź zakres po zmianie danych</h3>
            <div v-for="link in linkedReviews" :key="`${link.target}-${link.field}`" class="space-y-2">
              <p class="[overflow-wrap:anywhere]">
                {{ link.review?.replacement ? `Zamienić „${link.source}” na „${link.review.replacement}”?`
                  : `Opis „${link.review?.value}” był edytowany ręcznie. Jego źródło się zmieniło.` }}
              </p>
              <div class="flex flex-wrap gap-2">
                <UButton v-if="link.review?.replacement" type="button" size="sm" @click="resolveLink(draft!, link, 'update')">
                  Zastąp aktualną wartością
                </UButton>
                <UButton v-else type="button" size="sm" variant="outline" @click="resolveLink(draft!, link, 'keep')">Zachowaj jako własny opis</UButton>
                <UButton type="button" size="sm" variant="ghost" @click="resolveLink(draft!, link, 'remove')">Usuń doprecyzowanie</UButton>
              </div>
            </div>
            <div v-for="rowId in draft.rowReviews" :key="rowId" class="space-y-2">
              <p>W poprzednim wariancie wskazano „{{ labelOfReviewedRow(rowId) }}”. Czy ta część występuje w obecnej pracy?</p>
              <div class="flex flex-wrap gap-2">
                <UButton type="button" size="sm" variant="outline" @click="keepReviewedRow(rowId)">Zachowaj element</UButton>
                <UButton type="button" size="sm" variant="ghost" @click="removeScopeRow(draft!, rowId)">Usuń z rozpiski</UButton>
              </div>
            </div>
          </section>
          <ZakresPracy :key="state.selected" v-model:extent="draft.extent" v-model:detailed="draft.detailed" v-model:rows="draft.rows"
            v-model:grouping="draft.grouping" :profile="profile" :variant="variant" :catalog="scopeCatalog" :narrower="subject.narrower"
            :errors="fieldErrors" :range-value="rangeValue" :can-transfer-boundary="Boolean(variant && !hasFragment)"
            :qualifiers="Object.fromEntries(draft.rows.map(row => [row.id, rowQualifier(draft!, row)]))"
            @transfer="transfer" @qualifier="editRowQualifier" @remove="removeScopeRow(draft!, $event)" />
          <div class="flex flex-wrap justify-between gap-2">
            <UButton type="button" variant="outline" leading-icon="i-lucide-arrow-left" @click="go('work')">{{ wizard.back }}</UButton>
            <UButton type="submit" trailing-icon="i-lucide-arrow-right" :disabled="draft.extent === 'unknown'">{{ wizard.nextScope }}</UButton>
          </div>
        </form>

        <template v-else-if="state.step === 'process' && profile && groups.length">
          <p v-if="compactProcess" class="muted text-sm [overflow-wrap:anywhere]">{{ state.work?.title }} · {{ state.work?.version }}</p>
          <ProcesPracy v-model="state.answers" v-model:active="state.group" :evaluation="evaluation" :profile="profile"
            :compact="compactProcess" :work-changed="state.workChanged" @scope="go('scope')" />
          <div class="flex flex-wrap items-center gap-2">
            <UButton variant="ghost" size="sm" leading-icon="i-lucide-arrow-left" @click="go(state.beforeProcess)">{{ wizard.back }}</UButton>
            <UButton trailing-icon="i-lucide-arrow-right" class="ms-auto" :disabled="decision?.type !== 'pass'" @click="go('preview')">{{ copy.process.preview }}</UButton>
          </div>
        </template>

        <template v-else-if="state.issued">
          <p class="muted text-sm">{{ copy.statement.publishedHint }}</p>
          <PodgladZnaku :entry="state.issued" />
          <PobierzZnak :entry="state.issued" />
          <div class="flex flex-wrap gap-2">
            <UButton :to="`/d/${state.issued.number}`" variant="outline" trailing-icon="i-lucide-arrow-right">{{ copy.statement.open }}</UButton>
            <UButton variant="ghost" @click="startOver">{{ copy.statement.again }}</UButton>
          </div>
        </template>

        <template v-else-if="state.step === 'preview' && preview">
          <p v-if="!publicPreview" class="muted text-sm" role="status">{{ availability.demo ? copy.availability.demoEnd : copy.availability.issueOffline }}</p>
          <PodgladZnaku :entry="preview" :draft="publicPreview ? 'public' : 'demo'" />
          <MetrykaZnaku :entry="preview" show-title />
          <div class="border-s-2 border-primary ps-4">
            <h3 class="font-bold">{{ availability.demo ? copy.statement.exampleHeading : copy.statement.heading }}</h3>
            <blockquote class="muted mt-2 text-sm leading-relaxed">{{ preview.statement }}</blockquote>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton variant="outline" :disabled="busy" @click="go('work')">Zmień dane</UButton>
            <UButton variant="outline" :disabled="busy" @click="go('scope')">Zmień zakres</UButton>
            <UButton variant="outline" :disabled="busy" @click="go('process')">{{ copy.statement.change }}</UButton>
          </div>
          <template v-if="publicPreview">
            <div v-if="!session?.signedIn" class="space-y-3">
              <h3 class="font-bold">Zaloguj się, żeby opublikować deklarację</h3>
              <LogowanieEmail @signed-in="refreshSession()" />
            </div>
            <template v-else>
              <p class="muted text-sm">{{ copy.statement.publicHint }}</p>
              <label class="form-choice">
                <input v-model="confirmed" type="checkbox" :disabled="busy">
                <span>{{ confirmationText }}</span>
              </label>
            </template>
          </template>
          <div v-if="issueError" class="space-y-2">
            <p class="text-sm text-error" role="alert">{{ issueError }}</p>
            <NuxtLink v-if="retrySave" to="/moje-deklaracje" class="text-link text-sm">{{ copy.account.title }}</NuxtLink>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton variant="ghost" :disabled="busy" @click="startOver">{{ copy.statement.again }}</UButton>
            <UButton v-if="availability.demo" to="/rejestr">{{ copy.statement.seeExample }}</UButton>
            <UButton v-else-if="!publicPreview" variant="ghost" @click="retryAvailability()">{{ copy.availability.retry }}</UButton>
            <UButton v-else-if="session?.signedIn" :loading="busy" :disabled="!confirmed || !session.registryEnabled || Boolean(correctionError)"
              @click="issue">{{ copy.statement.publish }}</UButton>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.step-item { padding: .4rem .65rem; border-radius: .55rem; color: var(--muted); font-size: .85rem; font-weight: 700; }
.step-current, .step-link:hover { background: var(--green-wash); color: var(--green); }
</style>
