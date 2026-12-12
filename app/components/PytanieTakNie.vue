<script setup lang="ts">
import type { Answers } from '#shared/zasady'

defineProps<{ name: string, label: string, help?: string }>()
const model = defineModel<Answers['known']>({ required: true })
const options = [
  { value: 'yes', label: 'Tak' },
  { value: 'no', label: 'Nie' },
  { value: 'unknown', label: 'Nie wiem' },
] as const
</script>

<template>
  <fieldset class="space-y-3" :aria-describedby="help ? `${name}-help` : undefined">
    <legend class="text-base font-bold">{{ label }}</legend>
    <p v-if="help" :id="`${name}-help`" class="muted text-sm">{{ help }}</p>
    <slot />
    <div class="flex flex-wrap gap-2">
      <label v-for="item in options" :key="item.value" class="form-choice">
        <input v-model="model" type="radio" :name="name" :value="item.value">
        <span>{{ item.label }}</span>
      </label>
    </div>
  </fieldset>
</template>
