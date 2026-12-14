<script setup lang="ts">
import { boundaryRequired, boundaryValue, media, mediumIds, subjectLabel, variantKey } from '#shared/personalizacja'
import type { MediumId, Variant } from '#shared/personalizacja'
import type { ProfileId } from '#shared/profiles'
import type { DraftSubject, Extent } from '~/utils/szkic-formularza'

const props = defineProps<{
  kind: ProfileId
  variant?: Variant
  title: string
  version: string
  details: Record<string, string>
  extent: Extent
  detailed: boolean
  approved: boolean
  error?: string
}>()
const emit = defineEmits<{ approve: [confirmed: boolean], edit: [] }>()
const subject = defineModel<DraftSubject>({ required: true })
const key = computed(() => variantKey(props.variant))
const required = computed(() => boundaryRequired(props.variant, subject.value.narrower))
const fragment = computed(() => props.variant?.anchor === 'fragment')
const identify = computed(() => props.variant?.anchor === 'identify')
const canShowMedia = computed(() => props.extent !== 'part' && !(props.extent === 'all' && props.detailed))
const boundaryCheck = computed(() => required.value
  ? boundaryValue(props.variant, subject.value.boundary, props.details.length) : undefined)
const titleOnSign = computed(() => subjectLabel({
  kind: props.kind, title: props.title, version: props.version, details: props.details, extent: 'all', rows: [],
}, {
  ...subject.value,
  boundary: { ...subject.value.boundary, confirmed: !boundaryCheck.value?.error },
}))
const objectLabels: Record<string, string> = {
  'photo.series': 'Wybieram kadry z serii',
  'photo.album': 'Wybieram strony albumu',
  'book.print': 'Wybieram strony wydania',
  'illustration.series': 'Wybieram plansze z cyklu',
  'music.album': 'Wybieram ścieżki z albumu',
  'craft.series': 'Wybieram egzemplarze z kolekcji',
  'other.collection': 'Wybieram elementy ze zbioru',
}
const objectLabel = computed(() => objectLabels[key.value] ?? 'Podpisuję wybraną część obiektu')

function chooseMedium(id: MediumId, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const extraMedia = checked ? [...subject.value.extraMedia, id] : subject.value.extraMedia.filter(item => item !== id)
  subject.value = { ...subject.value, extraMedia }
}

function updateValue(value: string) {
  subject.value = { ...subject.value, boundary: { ...subject.value.boundary, value } }
}
</script>

<template>
  <section class="space-y-3 rounded-lg border border-default p-3 sm:p-4" aria-labelledby="scope-subject-heading">
    <h3 id="scope-subject-heading" class="font-bold">Co dokładnie podpisujesz?</h3>
    <p v-if="variant" class="muted text-sm [overflow-wrap:anywhere]">{{ variant.subject }} · {{ title }}</p>
    <p v-else class="muted text-sm [overflow-wrap:anywhere]">{{ title }}</p>
    <p v-if="kind === 'other'" class="muted text-sm [overflow-wrap:anywhere]">{{ details.description }}</p>
    <label v-if="!fragment && !identify" class="form-choice text-sm">
      <input type="checkbox" :checked="subject.narrower"
        @change="subject = { ...subject, narrower: ($event.target as HTMLInputElement).checked }">
      <span>{{ objectLabel }}</span>
    </label>
    <fieldset v-if="kind === 'subtitles' && variant" class="space-y-2">
      <legend class="text-sm font-bold">Jaki materiał podpisujesz?</legend>
      <div class="flex flex-wrap gap-2">
        <label class="form-choice text-sm">
          <input type="radio" name="subtitle-source" :checked="!subject.includeSource"
            @change="subject = { ...subject, includeSource: false }"><span>Plik napisów</span>
        </label>
        <label class="form-choice text-sm">
          <input type="radio" name="subtitle-source" :checked="subject.includeSource"
            @change="subject = { ...subject, includeSource: true }"><span>Materiał z napisami</span>
        </label>
      </div>
    </fieldset>
    <div v-if="required" id="scope-boundary" tabindex="-1" class="space-y-3">
      <fieldset v-if="identify" class="space-y-2">
        <legend class="text-sm font-bold">Jak oznaczyć przedmiot na znaku?</legend>
        <div class="flex flex-wrap gap-2">
          <label class="form-choice text-sm">
            <input type="radio" name="public-boundary-method" :checked="subject.boundary.mode === 'identity'"
              @change="subject = { ...subject, boundary: { mode: 'identity', value: '', confirmed: false } }">
            <span>Użyj tytułu i wersji</span>
          </label>
          <label class="form-choice text-sm">
            <input type="radio" name="public-boundary-method" :checked="subject.boundary.mode === 'label'"
              @change="subject = { ...subject, boundary: { mode: 'label', value: '', confirmed: false } }">
            <span>Podaj publiczny alias</span>
          </label>
        </div>
      </fieldset>
      <UFormField v-if="!fragment && subject.boundary.mode !== 'identity'" label="Publiczne oznaczenie zakresu"
        :error="error && !subject.boundary.value ? error : undefined" :description="variant?.example ? `Np. ${variant.example}` : undefined">
        <UInput id="scope-boundary-value" :model-value="subject.boundary.value" class="w-full"
          @update:model-value="updateValue(String($event ?? ''))" />
      </UFormField>
      <div v-if="titleOnSign && !boundaryCheck?.error" class="rounded-md border border-default p-3 text-sm [overflow-wrap:anywhere]">
        <p class="font-bold">{{ titleOnSign.label }}</p>
        <p class="muted mt-1">Ten opis będzie widoczny na znaku.</p>
        <p v-if="titleOnSign.outside" class="muted mt-1">Poza deklaracją pozostaną {{ titleOnSign.outside }}.</p>
      </div>
      <UButton v-if="fragment" type="button" variant="ghost" size="sm" @click="emit('edit')">Zmień oznaczenie fragmentu</UButton>
      <label class="form-choice text-sm">
        <input type="checkbox" :checked="approved" :disabled="Boolean(boundaryCheck?.error)"
          @change="emit('approve', ($event.target as HTMLInputElement).checked)">
        <span>Potwierdzam publiczne oznaczenie zakresu</span>
      </label>
      <p v-if="error" class="text-sm text-error">{{ error }}</p>
    </div>
    <details v-if="canShowMedia" class="text-sm">
      <summary class="cursor-pointer font-bold">Dodatkowe media objęte deklaracją</summary>
      <p v-if="variant" class="muted mt-2">{{ variant.optionalPrompt }}</p>
      <div class="mt-2 grid gap-2 sm:grid-cols-2">
        <label v-for="id in mediumIds" :key="id" class="form-choice">
          <input type="checkbox" :checked="subject.extraMedia.includes(id)" @change="chooseMedium(id, $event)">
          <span>{{ media[id].label }}</span>
        </label>
      </div>
    </details>
  </section>
</template>
