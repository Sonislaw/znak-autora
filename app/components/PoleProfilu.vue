<script setup lang="ts">
import type { DetailField } from '#shared/profiles'

const props = defineProps<{ field: DetailField, error?: string, generalOption?: boolean, canTransfer?: boolean }>()
const emit = defineEmits<{ addToScope: [] }>()
const value = defineModel<string>({ default: '' })
const inputId = computed(() => `detail-${props.field.id}`)
</script>

<template>
  <div class="space-y-2">
    <div v-if="field.type === 'select'" class="field">
      <label :for="inputId">{{ field.label }}</label>
      <select :id="inputId" v-model="value" class="native-select w-full" :aria-invalid="Boolean(error)"
        :aria-describedby="error ? `${inputId}-error` : undefined">
        <option value="">{{ generalOption ? 'Nie widzę odpowiedniego wariantu' : 'Wybierz opcję' }}</option>
        <option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.label }}</option>
      </select>
      <p v-if="error" :id="`${inputId}-error`" class="text-sm font-normal text-error">{{ error }}</p>
    </div>
    <UFormField v-else :label="field.label" :name="field.id" :required="field.required" :error="error"
      :description="`Np. ${field.hint}`">
      <UInput :id="inputId" v-model="value" :type="field.type === 'publicUrl' ? 'url' : 'text'" class="w-full" :required="field.required" />
    </UFormField>
    <p v-if="field.required" class="muted text-xs">Ta wartość będzie widoczna we wpisie.</p>
    <UButton v-if="field.range && canTransfer" type="button" size="sm" variant="ghost" :disabled="!value.trim()" @click="emit('addToScope')">
      Dodaj do zakresu
    </UButton>
  </div>
</template>
