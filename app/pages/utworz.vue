<script setup lang="ts">
import { numberSchema } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import { demoDeclarations } from '#shared/przyklady'
import { confirmationText, emptyAnswers, evaluateProcess, RULES_VERSION, STATEMENT_VERSION, statement, technicalTasks, workKinds, workSchema } from '#shared/zasady'
import type { Answers, TaskId, Work } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage, saveUnconfirmed } from '~/utils/komunikaty'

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

type DraftWork = Record<keyof Work, string>
function draftFrom(entry?: Work): DraftWork {
  return {
    name: entry?.name ?? '', title: entry?.title ?? '', kind: entry?.kind ?? '',
    version: entry?.version ?? '', extent: entry?.extent ?? '',
    scope: entry?.scope ?? '', exclude: entry?.exclude ?? '',
  }
}

const draftKey = `formularz:${correction ?? 'nowy'}`
const draft = useState<DraftWork>(draftKey, () => draftFrom(old.value))
const step = useState(`${draftKey}:krok`, () => 1)
const answers = useState<Answers>(`${draftKey}:odpowiedzi`, emptyAnswers)
const edited = useState(`${draftKey}:edytowany`, () => Boolean(correction))
const appliedExample = useState(`${draftKey}:przyklad`, () => false)
const attempt = useState<string | undefined>(`${draftKey}:proba`, () => undefined)
const issued = useState<Declaration | undefined>(`${draftKey}:wydany`, () => undefined)
const checkedWork = ref(false)
const parsedWork = computed(() => workSchema.safeParse(draft.value))
const work = computed(() => parsedWork.value.data)
const errors = computed<Record<string, string>>(() => checkedWork.value && !parsedWork.value.success
  ? Object.fromEntries(parsedWork.value.error.issues.map(issue => [String(issue.path[0]), issue.message]))
  : {})
const publicPreview = computed(() => availability.value.publish)
const steps = computed(() => [copy.work.step1, copy.work.step2, publicPreview.value ? copy.work.step3Live : copy.work.step3])
const pageTitle = computed(() => correction ? copy.account.correct : publicPreview.value ? copy.work.titleLive : copy.work.titleDemo)
const intro = computed(() => availability.value.demo ? copy.work.introDemo
  : publicPreview.value ? copy.work.introLive : copy.availability.issueOffline)
useSeoMeta({ title: () => `${pageTitle.value} | Znak Autora` })

const canFill = computed(() => availability.value.demo && !edited.value && !appliedExample.value
  && Object.values(draft.value).every(value => !value))
const fields = [
  { key: 'name', label: copy.work.name, hint: 'np. Anna Wydma', limit: 54 },
  { key: 'title', label: copy.work.title, hint: 'np. Latarnia na wydmie', limit: 80 },
] as const
const partialFields = [
  { key: 'scope', label: copy.work.scope, hint: copy.work.scopeExample, limit: 58 },
  { key: 'exclude', label: copy.work.exclude, hint: copy.work.excludeExample, limit: 72 },
] as const
const extentOptions = [
  { value: 'all', label: copy.work.all },
  { value: 'part', label: copy.work.part },
  { value: 'unknown', label: copy.work.unknown },
] as const

const heading = ref<HTMLElement>()
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const confirmed = ref(false)
const busy = ref(false)
const issueError = ref('')
const retrySave = ref(false)
const decision = computed(() => evaluateProcess(answers.value))
const showTasks = computed(() => answers.value.known === 'yes' && answers.value.use === 'yes' && answers.value.creative === 'no')
const showEffect = computed(() => showTasks.value && Boolean(answers.value.tasks.length)
  && !answers.value.tasks.some(task => task === 'other' || task === 'unknown'))

const taskHelp: Record<TaskId, string> = {
  typos: copy.process.effectText, punctuation: copy.process.effectText,
  noise: copy.process.effectMedia, mask: copy.process.effectMedia,
  dictate: copy.process.effectSpeech, transcribe: copy.process.effectSpeech,
  search: copy.process.effectSearch, organize: copy.process.effectFiles,
}
const effectHints = computed(() => [...new Set(technicalTasks.filter(task => answers.value.tasks.includes(task.id))
  .map(task => taskHelp[task.id]))])

const preview = computed<Declaration | undefined>(() => {
  if (!work.value || decision.value?.type !== 'pass') return
  return {
    ...work.value,
    number: 'PODGLĄD',
    tasks: decision.value.tasks,
    signature: decision.value.label,
    statement: statement(work.value, decision.value.tasks),
    confirmation: confirmationText,
    rulesVersion: RULES_VERSION,
    issuedAt: new Date().toISOString(),
    status: 'active',
    replacement: null,
    demo: true,
  }
})

function invalidatePreview(resetAttempt = true) {
  confirmed.value = false
  issueError.value = ''
  retrySave.value = false
  if (resetAttempt) attempt.value = undefined
}

watch(draft, () => {
  answers.value = emptyAnswers()
  invalidatePreview()
}, { deep: true })

watch(publicPreview, (enabled) => {
  if (!enabled) confirmed.value = false
})

function answer(question: 'known' | 'use' | 'creative' | 'effect', value: Answers['known']) {
  const order = ['known', 'use', 'creative', 'effect'] as const
  answers.value[question] = value
  for (const later of order.slice(order.indexOf(question) + 1)) answers.value[later] = ''
  if (question !== 'effect') answers.value.tasks = []
  invalidatePreview()
}

function toggleTask(id: string, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  answers.value.tasks = checked ? [...answers.value.tasks, id] : answers.value.tasks.filter(task => task !== id)
  answers.value.effect = ''
  invalidatePreview()
}

async function showStep(next: number) {
  step.value = next
  await nextTick()
  heading.value?.focus()
}

async function confirmWork() {
  checkedWork.value = true
  if (!parsedWork.value.success) {
    const field = parsedWork.value.error.issues[0]?.path[0]
    await nextTick()
    document.getElementById(`work-${String(field)}`)?.focus()
    return
  }
  await showStep(2)
}

function fillBook() {
  if (!canFill.value) return
  draft.value = draftFrom(demoDeclarations[0])
  appliedExample.value = true
}

async function startOver() {
  draft.value = draftFrom()
  answers.value = emptyAnswers()
  edited.value = false
  appliedExample.value = false
  checkedWork.value = false
  issued.value = undefined
  invalidatePreview()
  if (correction) {
    await navigateTo('/utworz')
    return
  }
  await showStep(1)
}

async function editAnswers() {
  invalidatePreview(false)
  await showStep(2)
}

async function issue() {
  if (busy.value || !confirmed.value || decision.value?.type !== 'pass' || !work.value) return
  if (!publicPreview.value || !session.value?.signedIn || !session.value.registryEnabled || correctionError.value) return
  busy.value = true
  issueError.value = ''
  attempt.value ??= crypto.randomUUID()
  try {
    const result = await $fetch<{ entry: Declaration }>('/api/deklaracje', {
      method: 'POST',
      body: { work: work.value, answers: answers.value, confirmed: true, attempt: attempt.value, replaces: correction, statementVersion: STATEMENT_VERSION },
    })
    issued.value = result.entry
    await showStep(3)
  } catch (problem) {
    retrySave.value = saveUnconfirmed(problem)
    issueError.value = retrySave.value ? copy.account.saveUnknown
      : errorMessage(problem, 'Nie udało się opublikować deklaracji.')
    await Promise.all([refreshSession(), retryAvailability()])
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="wrap page-section grid gap-8 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2.1fr)]">
    <aside>
      <NuxtLink to="/zasady" class="label text-link">Zasady 0.1</NuxtLink>
      <h1 class="page-title mt-3">{{ pageTitle }}</h1>
      <template v-if="correction">
        <p class="muted mt-4">Korekta wpisu <NuxtLink :to="`/d/${correction}`" class="text-link">{{ correction }}</NuxtLink>.</p>
        <p class="muted mt-2 text-sm">{{ copy.account.correctHelp }}</p>
      </template>
      <p v-else class="muted mt-4 max-w-sm">{{ intro }}</p>
      <ol class="mt-6 flex flex-wrap gap-2 lg:flex-col" aria-label="Kroki formularza">
        <li
          v-for="(label, index) in steps" :key="label"
          class="step-item" :class="{ 'step-current': index + 1 === step }"
          :aria-current="index + 1 === step ? 'step' : undefined"
        >
          <span>{{ index + 1 }}</span>{{ label }}
        </li>
      </ol>
    </aside>

    <div class="paper min-w-0">
      <UAlert v-if="correctionError" color="error" class="mb-5" :title="correctionError" />
      <form v-if="step === 1" class="flow" novalidate @input="edited = true" @submit.prevent="confirmWork">
        <h2 ref="heading" tabindex="-1" class="section-title text-2xl">{{ copy.work.question }}</h2>
        <p class="muted text-sm">{{ publicPreview ? copy.work.descriptionLive : availability.demo
          ? copy.work.descriptionDemo : 'Tak będą wyglądały dane na podglądzie znaku.' }}</p>
        <UButton v-if="canFill" type="button" variant="outline" :disabled="!mounted" @click="fillBook">
          {{ copy.extra.fill }}
        </UButton>
        <p v-if="appliedExample" class="muted text-sm" role="status">{{ copy.extra.filled }}</p>
        <UFormField v-for="field in fields" :key="field.key" :label="field.label" :name="field.key" :error="errors[field.key]" required>
          <UInput :id="`work-${field.key}`" v-model="draft[field.key]" :placeholder="field.hint" :maxlength="field.limit" class="w-full" :disabled="!mounted" required />
        </UFormField>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="field" for="work-kind">
            <span>{{ copy.work.kind }} <span class="text-error" aria-hidden="true">*</span></span>
            <select id="work-kind" v-model="draft.kind" class="native-select" :disabled="!mounted" required
              :aria-invalid="Boolean(errors.kind)" :aria-describedby="errors.kind ? 'work-kind-error' : undefined">
              <option value="">Wybierz rodzaj</option>
              <option v-for="kind in workKinds" :key="kind">{{ kind }}</option>
            </select>
            <span v-if="errors.kind" id="work-kind-error" class="font-normal text-error" role="alert">{{ errors.kind }}</span>
          </label>
          <UFormField :label="copy.work.version" name="version" :description="copy.work.versionHelp" :error="errors.version" required>
            <UInput id="work-version" v-model="draft.version" placeholder="np. wydanie II" maxlength="32" class="w-full" :disabled="!mounted" required />
          </UFormField>
        </div>
        <fieldset class="space-y-3" :aria-invalid="Boolean(errors.extent)"
          :aria-describedby="errors.extent || draft.extent === 'unknown' ? 'work-extent-help' : undefined">
          <legend class="text-base font-bold">{{ copy.work.extent }} <span class="text-error" aria-hidden="true">*</span></legend>
          <div class="flex flex-wrap gap-2">
            <label v-for="(option, index) in extentOptions" :key="option.value" class="form-choice">
              <input :id="index === 0 ? 'work-extent' : undefined" v-model="draft.extent" name="extent" type="radio" :value="option.value" :disabled="!mounted" required>
              <span>{{ option.label }}</span>
            </label>
          </div>
          <p v-if="draft.extent === 'unknown'" id="work-extent-help" class="muted text-sm" role="status">{{ copy.work.unknownHelp }}</p>
          <p v-else-if="errors.extent" id="work-extent-help" class="text-sm text-error" role="alert">{{ errors.extent }}</p>
        </fieldset>
        <div v-if="draft.extent === 'part'" class="grid gap-4 sm:grid-cols-2">
          <UFormField v-for="field in partialFields" :key="field.key" :label="field.label" :name="field.key" :error="errors[field.key]" required>
            <UInput :id="`work-${field.key}`" v-model="draft[field.key]" :placeholder="field.hint" :maxlength="field.limit" class="w-full" :disabled="!mounted" required />
          </UFormField>
        </div>
        <div class="flex justify-end">
          <UButton type="submit" trailing-icon="i-lucide-arrow-right" :disabled="!mounted || draft.extent === 'unknown' || Boolean(correctionError)">{{ copy.work.continue }}</UButton>
        </div>
      </form>

      <div v-else-if="step === 2" class="flow">
        <h2 ref="heading" tabindex="-1" class="section-title text-2xl">{{ copy.process.title }}</h2>
        <div v-if="work" class="space-y-2 rounded-lg border border-default p-3 text-sm [overflow-wrap:anywhere]">
          <p class="font-bold">{{ work.title }} · {{ work.version }}</p>
          <dl class="space-y-1">
            <div class="flex flex-wrap gap-x-2">
              <dt class="font-bold">{{ copy.statement.scope }}</dt>
              <dd class="muted">{{ work.scope || copy.statement.whole }}</dd>
            </div>
            <div v-if="work.scope" class="flex flex-wrap gap-x-2">
              <dt class="font-bold">{{ copy.statement.exclude }}</dt>
              <dd class="muted">{{ work.exclude }}</dd>
            </div>
          </dl>
          <p v-if="work.scope" class="muted">{{ copy.process.scopeHelp }}</p>
        </div>
        <PytanieTakNie
          name="known" :label="copy.process.known" :help="copy.process.knownHelp"
          :model-value="answers.known" @update:model-value="answer('known', $event)"
        />
        <PytanieTakNie
          v-if="answers.known === 'yes'" name="use" :label="copy.process.use" :help="copy.process.useHelp"
          :model-value="answers.use" @update:model-value="answer('use', $event)"
        />
        <PytanieTakNie
          v-if="answers.known === 'yes' && answers.use === 'yes'" name="creative"
          :label="copy.process.creative" :help="copy.process.creativeHelp"
          :model-value="answers.creative" @update:model-value="answer('creative', $event)"
        />
        <fieldset v-if="showTasks" class="space-y-3">
          <legend class="text-base font-bold">{{ copy.process.tasks }}</legend>
          <p class="muted text-sm">{{ copy.process.tasksHelp }}</p>
          <div class="grid gap-2 sm:grid-cols-2">
            <label v-for="task in technicalTasks" :key="task.id" class="form-choice">
              <input type="checkbox" :checked="answers.tasks.includes(task.id)" @change="toggleTask(task.id, $event)">
              <span>{{ task.label }}</span>
            </label>
            <label class="form-choice sm:col-span-2">
              <input type="checkbox" :checked="answers.tasks.includes('other')" @change="toggleTask('other', $event)">
              <span>{{ copy.process.other }}</span>
            </label>
            <label class="form-choice sm:col-span-2">
              <input type="checkbox" :checked="answers.tasks.includes('unknown')" @change="toggleTask('unknown', $event)">
              <span>{{ copy.process.unknown }}</span>
            </label>
          </div>
        </fieldset>
        <PytanieTakNie
          v-if="showEffect" name="effect" :label="copy.process.effect" :help="copy.process.effectHelp"
          :model-value="answers.effect" @update:model-value="answer('effect', $event)"
        >
          <p v-if="effectHints.length === 1" class="muted text-sm">{{ effectHints[0] }}</p>
          <details v-else class="text-sm">
            <summary class="cursor-pointer font-bold">Jak sprawdzić wybrane czynności?</summary>
            <ul class="muted mt-2 list-disc space-y-1 ps-5">
              <li v-for="hint in effectHints" :key="hint">{{ hint }}</li>
            </ul>
          </details>
        </PytanieTakNie>
        <div v-if="decision" class="qualification" :data-result="decision.type" role="status">
          <template v-if="decision.type === 'pass'">
            <p class="mb-1 text-sm">{{ copy.outcome.ok }}</p>
            <strong>{{ decision.label }}</strong>
          </template>
          <template v-else>
            <strong>{{ decision.title }}</strong>
            <p class="mt-1 text-sm">{{ decision.detail }}</p>
            <p v-if="decision.type === 'block'" class="mt-2 text-sm">{{ copy.outcome.blockNext }}</p>
          </template>
        </div>
        <p v-else-if="showTasks && !answers.tasks.length" class="muted text-sm" role="status">{{ copy.outcome.missing }}</p>
        <div class="flex flex-wrap justify-between gap-2">
          <UButton variant="outline" leading-icon="i-lucide-arrow-left" @click="showStep(1)">{{ copy.process.back }}</UButton>
          <UButton trailing-icon="i-lucide-arrow-right" :disabled="decision?.type !== 'pass'" @click="showStep(3)">{{ copy.process.preview }}</UButton>
        </div>
      </div>

      <div v-else-if="issued" class="flow">
        <h2 ref="heading" tabindex="-1" class="section-title text-2xl">{{ copy.statement.published }}</h2>
        <p class="muted text-sm">{{ copy.statement.publishedHint }}</p>
        <PodgladZnaku :entry="issued" />
        <PobierzZnak :entry="issued" />
        <div class="flex flex-wrap gap-2">
          <UButton :to="`/d/${issued.number}`" variant="outline" trailing-icon="i-lucide-arrow-right">{{ copy.statement.open }}</UButton>
          <UButton variant="ghost" @click="startOver">{{ copy.statement.again }}</UButton>
        </div>
      </div>

      <div v-else-if="preview" class="flow">
        <h2 ref="heading" tabindex="-1" class="section-title text-2xl">{{ publicPreview ? copy.statement.reviewTitle : copy.statement.previewTitle }}</h2>
        <p v-if="!publicPreview" class="muted text-sm" role="status">{{ availability.demo ? copy.availability.demoEnd : copy.availability.issueOffline }}</p>
        <PodgladZnaku :entry="preview" :draft="publicPreview ? 'public' : 'demo'" />
        <MetrykaZnaku :entry="preview" show-title />
        <div class="border-s-2 border-primary ps-4">
          <h3 class="font-bold">{{ availability.demo ? copy.statement.exampleHeading : copy.statement.heading }}</h3>
          <blockquote class="muted mt-2 text-sm leading-relaxed">{{ preview.statement }}</blockquote>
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
          <UButton variant="outline" leading-icon="i-lucide-arrow-left" :disabled="busy" @click="editAnswers">{{ copy.statement.change }}</UButton>
          <template v-if="availability.demo">
            <UButton to="/rejestr">{{ copy.statement.seeExample }}</UButton>
            <UButton variant="ghost" @click="startOver">{{ copy.statement.again }}</UButton>
          </template>
          <UButton v-else-if="!publicPreview" variant="ghost" @click="retryAvailability()">{{ copy.availability.retry }}</UButton>
          <UButton v-else-if="session?.signedIn" :loading="busy" :disabled="!confirmed || !session.registryEnabled || Boolean(correctionError)" @click="issue">{{ copy.statement.publish }}</UButton>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.step-item { display: flex; align-items: center; gap: .55rem; padding: .5rem .65rem; border-radius: .55rem; color: var(--muted); font-size: .85rem; font-weight: 700; }
.step-item span { display: grid; place-items: center; border: 1px solid var(--line); border-radius: 50%; width: 1.55rem; height: 1.55rem; font: .7rem var(--font-mono); }
.step-current { background: var(--green-wash); color: var(--green); }
.step-current span { border-color: var(--green); }
.qualification { border-radius: .6rem; padding: .9rem 1rem; background: var(--green-wash); color: var(--green); }
.qualification[data-result="wait"] { background: var(--ochre-wash); color: var(--ochre); }
.qualification[data-result="block"] { background: var(--red-wash); color: var(--red); }
</style>
