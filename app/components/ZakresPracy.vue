<script setup lang="ts">
import { isCustomPart, labelForRow, partLabel, scopeWarning } from '#shared/formularz'
import type { DraftRow, RowState } from '#shared/formularz'
import { media, mediumIds, variantKey } from '#shared/personalizacja'
import type { MediumId, Variant, VariantPart } from '#shared/personalizacja'
import type { WorkProfile } from '#shared/profiles'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { boundaryTarget } from '~/utils/szkic-formularza'

const props = defineProps<{
  profile: WorkProfile
  variant?: Variant
  catalog?: { primary: VariantPart[], extras: VariantPart[] }
  narrower?: boolean
  errors: Record<string, string>
  rangeValue?: string
  canTransferBoundary?: boolean
  qualifiers: Record<string, string>
}>()
const emit = defineEmits<{ transfer: [target: string], qualifier: [row: DraftRow, value: string], remove: [id: string] }>()
const extent = defineModel<'' | 'all' | 'part' | 'unknown'>('extent', { required: true })
const detailed = defineModel<boolean>('detailed', { required: true })
const rows = defineModel<DraftRow[]>('rows', { required: true })
const grouping = defineModel<'' | 'same' | 'each'>('grouping', { required: true })
const wizard = copy.wizard
const key = computed(() => variantKey(props.variant))
const whole = computed(() => props.variant?.anchor === 'fragment' ? 'Cały wskazany fragment'
  : key.value === 'photo.series' ? (props.narrower ? 'Wszystkie wskazane kadry' : 'Wszystkie zdjęcia w serii') : wizard.all)
const extentOptions = computed(() => [
  { value: 'all', label: whole.value, help: 'Znam sposób powstania wszystkich elementów tej wersji.' },
  { value: 'part', label: props.variant?.anchor === 'fragment' ? 'Wybrane elementy tego fragmentu' : wizard.part,
    help: 'Wskażę, co podpisuję i co pozostaje poza deklaracją.' },
  { value: 'unknown', label: wizard.unknown, help: '' },
] as const)
const states = [
  { value: 'included', label: wizard.included },
  { value: 'excluded', label: wizard.excluded },
  { value: 'absent', label: wizard.absent },
] as const
const hasRows = computed(() => extent.value === 'part' || (extent.value === 'all' && detailed.value))
const included = computed(() => rows.value.filter(row => row.state === 'included'))
const pending = ref<Pick<DraftRow, 'id' | 'state'>[]>([])
const rangePart = ref('')
const additional = ref('')
const warning = computed(() => scopeWarning(props.profile, rows.value))
const stateOf = (row: DraftRow) => extent.value === 'all' && row.state === 'excluded' ? '' : row.state
const missing = computed(() => rows.value.filter(row => !isCustomPart(row.id) && !stateOf(row)))
const available = computed(() => props.catalog?.extras.filter(part => !rows.value.some(row => row.id === part.id)) ?? [])
const labels = computed(() => new Map([...props.catalog?.primary ?? [], ...props.catalog?.extras ?? []].map(part => [part.id, part.label])))
const customRows = computed(() => rows.value.filter(row => isCustomPart(row.id)))
const rowName = (row: DraftRow) => row.label ?? labels.value.get(row.id) ?? labelForRow(props.profile, row)
const displayedName = (row: DraftRow) => partLabel({ label: rowName(row), qualifier: props.qualifiers[row.id] })
const scopeHelp = computed(() => props.variant?.kind === 'photo'
  ? 'Możesz podpisać kadr bez opisu. Uwzględnij całą obróbkę tego kadru.'
  : props.variant?.kind === 'code'
    ? 'Możesz podpisać osobny moduł. Uwzględnij każdą zmianę kodu, która do niego trafiła.'
    : props.profile.scopeHelp)
const rowId = (row: DraftRow, key: string) => `part-${row.id}-${key}`
const pluralRules = new Intl.PluralRules('pl')
const bulkLabel = computed(() => {
  const count = pending.value.length
  const noun = { one: 'pozycję', few: 'pozycje' }[pluralRules.select(count) as 'one' | 'few'] ?? 'pozycji'
  return `Oznaczono ${count} ${noun} jako nieobecne.`
})

function changeState(row: DraftRow, state: RowState) {
  pending.value = pending.value.filter(change => change.id !== row.id)
  row.state = state
}

function markAbsent() {
  const updated = missing.value
  pending.value = updated.map(({ id, state }) => ({ id, state }))
  for (const row of updated) row.state = 'absent'
}

function undoAbsent() {
  for (const row of rows.value) {
    const change = pending.value.find(change => change.id === row.id)
    if (change && row.state === 'absent') row.state = change.state
  }
  pending.value = []
}

async function addCustom() {
  const id = `custom-${crypto.randomUUID()}`
  rows.value.push({ id, state: '', label: '' })
  await nextTick()
  document.getElementById(`part-${id}-label`)?.focus()
}

function removeCustom(id: string) {
  emit('remove', id)
  nextTick(() => document.getElementById('scope-add')?.focus())
}

async function addStandard() {
  const part = available.value.find(part => part.id === additional.value)
  if (!part) return
  rows.value.push({ id: part.id, state: '' })
  additional.value = ''
  await nextTick()
  document.getElementById(`part-${part.id}-state`)?.focus()
}

function chooseMedium(row: DraftRow, id: MediumId, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const chosen = row.media ?? []
  row.media = checked ? [...chosen, id] : chosen.filter(item => item !== id)
}
</script>

<template>
  <fieldset class="space-y-2" :aria-label="wizard.extent" :aria-describedby="errors['scope-extent'] ? 'scope-extent-error' : undefined">
    <legend class="mb-2 text-base font-bold">Które elementy obejmuje deklaracja?</legend>
    <label v-for="(option, index) in extentOptions" :key="option.value" class="form-choice">
      <input :id="index === 0 ? 'scope-extent' : undefined" v-model="extent" name="extent" type="radio" :value="option.value"
        :aria-labelledby="`scope-label-${option.value}`" :aria-describedby="option.help ? `scope-help-${option.value}` : undefined">
      <span class="space-y-1">
        <strong :id="`scope-label-${option.value}`" class="block">{{ option.label }}</strong>
        <span v-if="option.help" :id="`scope-help-${option.value}`" class="muted block text-sm">{{ option.help }}</span>
      </span>
    </label>
    <p v-if="errors['scope-extent']" id="scope-extent-error" class="text-sm text-error">{{ errors['scope-extent'] }}</p>
  </fieldset>
  <label v-if="extent === 'all'" class="form-choice">
    <input v-model="detailed" type="checkbox">
    <span>Opisz osobno części tej pracy</span>
  </label>
  <div v-if="extent === 'unknown' || hasRows" class="rounded-lg border border-default p-3 text-sm">
    <p>{{ scopeHelp }}</p>
    <p v-if="variant" class="muted mt-2">{{ variant.optionalPrompt }}</p>
  </div>
  <div v-if="rangeValue" class="rounded-lg border border-default p-3 text-sm">
    <p class="[overflow-wrap:anywhere]">Wybierz, gdzie dodać „{{ rangeValue }}”.</p>
    <UButton v-if="canTransferBoundary" type="button" class="mt-2" variant="outline" @click="emit('transfer', boundaryTarget)">
      Użyj w oznaczeniu przedmiotu
    </UButton>
    <div v-if="hasRows && included.length" class="mt-2 flex flex-wrap items-end gap-2">
      <label class="field min-w-0 max-w-full" for="scope-range-part">
        Część do doprecyzowania
        <select id="scope-range-part" v-model="rangePart" class="native-select max-w-full">
          <option value="">Wybierz objętą część</option>
          <option v-for="row in included" :key="row.id" :value="row.id">{{ displayedName(row) || 'Własna część' }}</option>
        </select>
      </label>
      <UButton type="button" variant="outline" :disabled="!included.some(row => row.id === rangePart)" @click="emit('transfer', rangePart)">
        Dodaj do zakresu
      </UButton>
    </div>
  </div>
  <template v-if="hasRows">
    <div id="scope-rows" tabindex="-1" class="space-y-2">
      <p v-if="errors['scope-rows']" class="text-sm text-error">{{ errors['scope-rows'] }}</p>
      <div class="flex flex-wrap items-center gap-2">
        <UButton v-if="missing.length" type="button" variant="outline" size="sm" @click="markAbsent">
          Pozostałe elementy nie występują
        </UButton>
        <UButton v-if="extent === 'all'" type="button" variant="ghost" size="sm" @click="extent = 'part'">
          Zmień zakres na wybrane części
        </UButton>
        <UButton v-else-if="included.length && !rows.some(row => row.state === 'excluded')" type="button"
          variant="ghost" size="sm" @click="extent = 'all'; detailed = false">
          Podpisz całą pracę
        </UButton>
      </div>
      <p v-if="pending.length" class="muted text-sm" role="status">{{ bulkLabel }}</p>
      <UButton v-if="pending.length" type="button" size="sm" variant="ghost" @click="undoAbsent">Cofnij oznaczenie</UButton>
    </div>
    <div class="space-y-3">
      <fieldset v-for="row in rows" :key="row.id" class="min-w-0 rounded-lg border border-default p-3"
        :aria-describedby="errors[rowId(row, 'state')] || !stateOf(row) ? rowId(row, 'state-help') : undefined">
        <legend class="px-1 text-sm font-bold [overflow-wrap:anywhere]">
          {{ isCustomPart(row.id) ? `Własna część ${customRows.indexOf(row) + 1}` : rowName(row) }}
        </legend>
        <div v-if="isCustomPart(row.id)" class="mb-3 flex flex-wrap items-end gap-2">
          <UFormField label="Nazwa własnej części" :error="errors[rowId(row, 'label')]" required class="min-w-0 flex-1">
            <UInput :id="rowId(row, 'label')" v-model="row.label" class="w-full" required />
          </UFormField>
          <UButton type="button" variant="ghost" size="sm" :aria-label="`Usuń własną część ${customRows.indexOf(row) + 1}`"
            @click="removeCustom(row.id)">Usuń część</UButton>
        </div>
        <div class="grid gap-2 xl:grid-cols-3">
          <label v-for="(state, position) in states.filter(item => item.value !== 'absent' || !isCustomPart(row.id))"
            :key="state.value" class="form-choice text-sm">
            <input :id="position === 0 ? rowId(row, 'state') : undefined" type="radio" :name="`scope-${row.id}`"
              :value="state.value" :checked="stateOf(row) === state.value"
              :disabled="extent === 'all' && state.value === 'excluded'"
              @change="changeState(row, state.value)">
            <span>{{ state.label }}</span>
          </label>
        </div>
        <p v-if="errors[rowId(row, 'state')] || !stateOf(row)" :id="rowId(row, 'state-help')"
          class="mt-2 text-xs" :class="errors[rowId(row, 'state')] ? 'text-error' : 'muted'">
          {{ errors[rowId(row, 'state')] || 'Określ, czy ta część występuje i czy ją podpisujesz.' }}
        </p>
        <div v-if="stateOf(row) === 'included' || stateOf(row) === 'excluded'" class="mt-3 space-y-3">
          <UFormField label="Doprecyzowanie części (opcjonalne)" :error="errors[rowId(row, 'qualifier')]">
            <UInput :id="rowId(row, 'qualifier')" :model-value="qualifiers[row.id]" class="w-full" placeholder="Np. numery stron lub ujęć"
              @update:model-value="emit('qualifier', row, String($event ?? ''))" />
          </UFormField>
          <p v-if="qualifiers[row.id]" class="muted text-sm [overflow-wrap:anywhere]">{{ displayedName(row) }}</p>
          <label v-if="isCustomPart(row.id) && row.state === 'included'" class="field" :for="rowId(row, 'context')">
            Podobna część jako kontekst pytań (opcjonalne)
            <select :id="rowId(row, 'context')" v-model="row.context" class="native-select"
              :aria-describedby="errors[rowId(row, 'context')] ? rowId(row, 'context-error') : undefined">
              <option :value="undefined">Wszystkie pytania tego rodzaju</option>
              <option v-for="[id, label] in labels" :key="id" :value="id">{{ label }}</option>
            </select>
            <span v-if="errors[rowId(row, 'context')]" :id="rowId(row, 'context-error')" class="text-sm text-error">
              {{ errors[rowId(row, 'context')] }}
            </span>
          </label>
          <details v-if="row.state === 'included'" class="text-sm">
            <summary class="cursor-pointer font-bold">{{ isCustomPart(row.id) ? 'Media tej części' : 'Dodatkowe media tej części' }}</summary>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <label v-for="id in mediumIds" :key="id" class="form-choice text-sm">
                <input type="checkbox" :checked="row.media?.includes(id)" @change="chooseMedium(row, id, $event)">
                <span>{{ media[id].label }}</span>
              </label>
            </div>
          </details>
        </div>
      </fieldset>
    </div>
    <p v-if="warning" class="muted text-sm">Sprawdź, czy „{{ warning }}” to jedna część. Jeśli masz na myśli kilka, dodaj każdą jako samodzielny wiersz.</p>
    <details v-if="variant" class="space-y-3 rounded-lg border border-default p-3 text-sm">
      <summary class="cursor-pointer font-bold">Dodaj inny element</summary>
      <div v-if="available.length" class="flex flex-wrap items-end gap-2">
        <label class="field min-w-0" for="scope-add-part">
          Inny element z listy
          <select id="scope-add-part" v-model="additional" class="native-select">
            <option value="">Wybierz element</option>
            <option v-for="part in available" :key="part.id" :value="part.id">{{ part.label }}</option>
          </select>
        </label>
        <UButton type="button" variant="outline" :disabled="!additional" @click="addStandard">Dodaj element</UButton>
      </div>
      <UButton id="scope-add" type="button" icon="i-lucide-plus" variant="outline" @click="addCustom">Dodaj własną część</UButton>
    </details>
    <UButton v-else id="scope-add" type="button" icon="i-lucide-plus" variant="outline" @click="addCustom">Dodaj własną część</UButton>
    <fieldset v-if="included.length > 1" class="space-y-3 pt-2"
      :aria-describedby="errors['scope-grouping'] ? 'scope-grouping-error' : undefined">
      <legend class="font-bold">{{ wizard.grouping }}</legend>
      <div class="flex flex-wrap gap-2">
        <label class="form-choice">
          <input id="scope-grouping" v-model="grouping" name="grouping" type="radio" value="same"><span>{{ wizard.same }}</span>
        </label>
        <label class="form-choice">
          <input v-model="grouping" name="grouping" type="radio" value="each"><span>{{ wizard.each }}</span>
        </label>
      </div>
      <p v-if="errors['scope-grouping']" id="scope-grouping-error" class="text-sm text-error">{{ errors['scope-grouping'] }}</p>
    </fieldset>
    <dl v-if="included.length" class="space-y-2 rounded-lg border border-default p-3 text-sm [overflow-wrap:anywhere]">
      <div><dt class="font-bold">Obejmuje deklaracja</dt><dd class="muted">{{ included.map(displayedName).filter(Boolean).join(', ') }}</dd></div>
      <div v-if="rows.some(row => stateOf(row) === 'excluded')">
        <dt class="font-bold">Poza deklaracją</dt><dd class="muted">{{ rows.filter(row => stateOf(row) === 'excluded').map(displayedName).join(', ') }}</dd>
      </div>
    </dl>
  </template>
</template>
