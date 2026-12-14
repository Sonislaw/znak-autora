<script setup lang="ts">
import {
  joinParts, missingAnswer, otherTask, processBranch, unknownTask,
} from '#shared/formularz'
import type { evaluateScope, GroupAnswer, GroupAnswers, ProcessGroup, Response, TaskChoice } from '#shared/formularz'
import type { WorkProfile } from '#shared/profiles'
import { technicalTasks } from '#shared/zasady'
import type { TaskId } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

const props = defineProps<{
  evaluation: ReturnType<typeof evaluateScope>
  profile: WorkProfile
  workChanged: boolean
  compact: boolean
}>()
const emit = defineEmits<{ scope: [] }>()
const answers = defineModel<GroupAnswers>({ required: true })
const active = defineModel<string>('active', { required: true })
const wizard = copy.wizard
const groupHeading = ref<HTMLElement>()
const current = computed(() => Math.max(0, props.evaluation.results.findIndex(item => item.group.id === active.value)))
const result = computed(() => props.evaluation.results[current.value]!)
const group = computed(() => result.value.group)
const answer = computed(() => answers.value[group.value.id] ?? {})
const quickAnswer = computed(() => answer.value.known === 'yes' ? answer.value.use ?? '' : answer.value.known ? 'unknown' : '')
const branch = computed(() => processBranch(group.value, answer.value))
const decision = computed(() => result.value.decision)
const tasks = computed(() => {
  const first = group.value.priority ?? props.profile.tasks
  const recommended = first.map(id => technicalTasks.find(task => task.id === id)!)
  return [
    ...recommended,
    ...technicalTasks.filter(task => !first.includes(task.id)),
    { id: otherTask, label: copy.process.other },
    { id: unknownTask, label: copy.process.unknown },
  ]
})
const hintGroups = {
  typos: 'effectText', punctuation: 'effectText', noise: 'effectNoise', mask: 'effectMask',
  dictate: 'effectSpeech', transcribe: 'effectSpeech', search: 'effectSearch', organize: 'effectFiles',
} as const satisfies Record<TaskId, keyof typeof copy.process>
const hints = computed(() => {
  const groups = new Set(technicalTasks.filter(task => answer.value.tasks?.includes(task.id)).map(task => hintGroups[task.id]))
  return [...groups].map(group => copy.process[group])
})
const reviewEffect = computed(() => branch.value.effect && decision.value?.type === 'wait')
const summary = computed(() => {
  const total = props.evaluation.decision
  if (!total) return
  if (total.type === 'pass') return `Podpis całej deklaracji · ${total.label}`
  return total.type === 'block' ? 'Wydanie znaku dla tego zakresu jest niedostępne' : 'Ocena całej deklaracji jest wstrzymana'
})

function groupLabel(group: ProcessGroup) {
  return joinParts(group.parts.map(part => part.label)) || group.subject || wizard.all
}

function save(value: GroupAnswer) {
  answers.value = { ...answers.value, [group.value.id]: value }
}

function updateQuick(value: Response | '') {
  if (!value) return
  save(value === 'unknown' ? { known: 'unknown' } : { known: 'yes', use: value })
}

function update(field: 'known' | 'use' | 'rest' | 'effect', value: Response | '') {
  if (!value) return
  const { known, use, checks } = answer.value
  if (field === 'known') save({ known: value })
  if (field === 'use') save({ known, use: value })
  if (field === 'rest') save({ known, use, checks, rest: value })
  if (field === 'effect') save({ ...answer.value, effect: value })
}

function check(id: string, value: Response | '') {
  if (!value) return
  const { known, use, checks } = answer.value
  const index = group.value.checks.findIndex(question => question.id === id)
  const retained = Object.fromEntries(group.value.checks.slice(0, index).flatMap(question => {
    const previous = checks?.[question.id]
    return previous ? [[question.id, previous]] : []
  }))
  save({ known, use, checks: { ...retained, [id]: value } })
}

function toggle(id: TaskChoice, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const { effect: _, tasks = [], ...previous } = answer.value
  const selected = checked ? [...tasks, id] : tasks.filter(task => task !== id)
  save(selected.length ? { ...previous, tasks: selected } : previous)
}

async function selectGroup(id: string) {
  active.value = id
  await nextTick()
  groupHeading.value?.focus()
}

function resultText(item: typeof result.value) {
  if (item.decision?.type === 'pass') return item.decision.label
  if (item.decision?.type === 'block') return wizard.block
  if (item.decision?.type === 'wait') return wizard.wait
  return 'Brakuje odpowiedzi'
}

const missing = computed(() => {
  if (decision.value || !answer.value.known) return
  const key = missingAnswer(group.value, answer.value)
  if (key.startsWith('checks.')) return { id: `process-${key.slice(7)}`, message: 'Uzupełnij odpowiedź o wkładzie twórczym AI.' }
  const messages = {
    known: 'Określ, czy znasz proces powstania tej części.',
    use: 'Odpowiedz, czy przy tej części używano AI.',
    rest: 'Odpowiedz, czy AI pomagała twórczo w inny sposób.',
    tasks: copy.outcome.missing,
    effect: 'Potwierdź, czy efekty zostały sprawdzone.',
  }
  return { id: `process-${key}`, message: messages[key as keyof typeof messages] }
})

function focusQuestion(id: string) {
  document.getElementById(id)?.focus()
}
</script>

<template>
  <p v-if="workChanged" class="muted text-sm" role="status">{{ copy.process.workChanged }}</p>
  <p v-if="!compact" class="muted text-sm">Odpowiadasz za cały proces powstania wskazanej części. Uwzględnij współtwórców, wykonawców i gotowe materiały. Jeśli ktoś inny miał wpływ na tę część, ustal z nim, jak pracował.</p>
  <nav v-if="evaluation.results.length > 1" aria-label="Części do oceny" class="grid gap-2 sm:grid-cols-2">
    <button v-for="item in evaluation.results" :key="item.group.id" type="button" class="group-link"
      :aria-current="group.id === item.group.id ? 'true' : undefined" @click="selectGroup(item.group.id)">
      <strong class="block">{{ groupLabel(item.group) }}</strong>
      <span class="muted block text-xs">{{ resultText(item) }}</span>
    </button>
  </nav>
  <div v-if="!compact" class="space-y-2 rounded-lg border border-default p-3 text-sm [overflow-wrap:anywhere]">
    <h3 ref="groupHeading" tabindex="-1" class="font-bold">
      <template v-if="evaluation.results.length > 1">Część {{ current + 1 }} z {{ evaluation.results.length }} · </template>
      {{ groupLabel(group) }}
    </h3>
    <p v-if="group.parts.length && group.subject && group.subject !== groupLabel(group)" class="muted">{{ group.subject }}</p>
    <p v-if="group.parts.length" class="muted">Uwzględnij czynności, które wpłynęły na wymienione części.</p>
    <p v-if="!group.automation" class="muted">{{ profile.processHelp }}</p>
    <p v-if="group.noContext" class="muted">Własna część bez wskazanego kontekstu ma pełny zestaw pytań. Odpowiadaj o wskazanym zakresie.</p>
  </div>
  <PytanieTakNie v-if="compact" name="process-quick" :label="copy.process.quickQuestion" :help="copy.process.quickHelp" hide-legend
    :labels="copy.process.quickOptions" :model-value="quickAnswer" @update:model-value="updateQuick" />
  <template v-else>
    <PytanieTakNie name="process-known" :label="group.known ?? wizard.known" :model-value="answer.known ?? ''"
      @update:model-value="update('known', $event)" />
    <PytanieTakNie v-if="branch.use" name="process-use" :label="group.use ?? wizard.use"
      :help="group.automation ?? 'Sprawdź, jakie funkcje automatyczne działały w narzędziach przy tej pracy.'"
      :model-value="answer.use ?? ''" @update:model-value="update('use', $event)" />
  </template>
  <div v-if="branch.checks" class="flow" role="group" aria-label="Pytania o wkład twórczy AI">
    <PytanieTakNie v-for="question in branch.questions" :key="question.id" :name="`process-${question.id}`" :label="question.label" :help="question.help"
      :model-value="answer.checks?.[question.id] ?? ''" @update:model-value="check(question.id, $event)" />
  </div>
  <PytanieTakNie v-if="branch.rest" name="process-rest" :label="wizard.rest" :model-value="answer.rest ?? ''"
    @update:model-value="update('rest', $event)" />
  <fieldset v-if="branch.tasks" class="space-y-3">
    <legend class="text-base font-bold">{{ copy.process.tasks }}</legend>
    <p class="muted text-sm">{{ copy.process.tasksHelp }}</p>
    <div class="grid gap-2 sm:grid-cols-2">
      <label v-for="(task, index) in tasks" :key="task.id" class="form-choice"
        :class="task.id === otherTask || task.id === unknownTask ? 'sm:col-span-2' : undefined">
        <input :id="index === 0 ? 'process-tasks' : undefined" type="checkbox" :checked="answer.tasks?.includes(task.id)"
          @change="toggle(task.id, $event)">
        <span>{{ task.label }}</span>
      </label>
    </div>
  </fieldset>
  <PytanieTakNie v-if="branch.effect" name="process-effect" :label="wizard.effect"
    :help="!reviewEffect && hints.length === 1 ? hints[0] : undefined"
    :model-value="answer.effect ?? ''" @update:model-value="update('effect', $event)">
    <details v-if="!reviewEffect && hints.length > 1" class="text-sm">
      <summary class="cursor-pointer font-bold">Jak sprawdzić wybrane czynności?</summary>
      <ul class="muted mt-2 list-disc space-y-1 ps-5">
        <li v-for="hint in hints" :key="hint">{{ hint }}</li>
      </ul>
    </details>
  </PytanieTakNie>
  <div v-if="decision" :class="compact && decision.type === 'pass' && answer.use === 'no' ? 'sr-only' : 'qualification'"
    :data-result="decision.type" role="status">
    <strong>{{ resultText(result) }}</strong>
    <ul v-if="reviewEffect && hints.length > 1" class="mt-2 list-disc space-y-1 ps-5 text-sm">
      <li v-for="hint in hints" :key="hint">{{ hint }}</li>
    </ul>
    <p v-else-if="decision.type !== 'pass'" class="mt-1 text-sm">{{ reviewEffect ? hints[0] : decision.detail }}</p>
    <p v-if="reviewEffect" class="mt-2 text-sm">Jeśli AI dopisała treść, wróć do odpowiedniego pytania o jej wkład.</p>
    <div v-if="decision.type === 'block'" class="mt-2 flex flex-wrap gap-3 text-sm">
      <button type="button" class="text-link" @click="emit('scope')">Sprawdź zakres</button>
      <NuxtLink to="/zasady" class="text-link">Zobacz zasady</NuxtLink>
    </div>
  </div>
  <p v-else-if="missing" class="muted text-sm" role="status">
    <a :href="`#${missing.id}`" class="text-link" @click.prevent="focusQuestion(missing.id)">{{ missing.message }}</a>
  </p>
  <div v-if="evaluation.results.length > 1" class="flex flex-wrap items-center justify-between gap-2">
    <p v-if="summary" class="font-bold" role="status">{{ summary }}</p>
    <UButton v-if="evaluation.results[current + 1]" type="button" variant="outline"
      @click="selectGroup(evaluation.results[current + 1]!.group.id)">Następna część</UButton>
  </div>
</template>

<style scoped>
.group-link { width: 100%; padding: .65rem .8rem; border: 1px solid var(--line); border-radius: .55rem; text-align: start; overflow-wrap: anywhere; }
.group-link[aria-current] { border-color: var(--green); background: var(--green-wash); }
.qualification { border-radius: .6rem; padding: .9rem 1rem; background: var(--green-wash); color: var(--green); overflow-wrap: anywhere; }
.qualification[data-result="wait"] { background: var(--ochre-wash); color: var(--ochre); }
.qualification[data-result="block"] { background: var(--red-wash); color: var(--red); }
</style>
