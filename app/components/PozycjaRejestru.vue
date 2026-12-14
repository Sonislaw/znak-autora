<script setup lang="ts">
import { formatDate, statuses } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import { publicScopeLabel } from '#shared/formularz'

const props = defineProps<{ entry: Declaration, registryResult?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const target = computed(() => {
  const path = `/d/${props.entry.number}`
  return props.registryResult ? { path, state: { znakAutoraRegistryResult: true } } : path
})
</script>

<template>
  <div class="grid gap-3 text-sm sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] sm:items-start sm:gap-6">
    <div class="min-w-0">
      <NuxtLink :to="target" :id="registryResult ? `wynik-${entry.number}` : undefined"
        class="block font-display text-lg font-bold break-words hover:underline" @click.left.exact="emit('open')">{{ entry.title }}</NuxtLink>
      <p class="muted mt-1 break-words">{{ entry.name }} · {{ entry.kind }} · {{ entry.version }}</p>
    </div>
    <div class="min-w-0">
      <p class="font-bold break-words" :style="{ color: entry.tasks.length ? 'var(--ochre)' : 'var(--green)' }">{{ entry.signature }}</p>
      <p class="muted mt-1 break-words">{{ publicScopeLabel(entry) }}</p>
      <p v-if="entry.snapshot?.subject && entry.scope" class="muted mt-1 break-words">{{ entry.scope }}</p>
    </div>
    <div class="muted flex flex-wrap gap-2 text-xs sm:flex-col sm:items-end sm:gap-1">
      <span class="font-mono">{{ entry.number }}</span>
      <span>{{ statuses[entry.status] ?? 'Brak informacji o statusie' }} · {{ formatDate(entry.issuedAt) }}</span>
      <span v-if="entry.demo" class="font-mono">Przykład</span>
    </div>
  </div>
</template>
