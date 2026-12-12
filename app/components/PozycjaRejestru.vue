<script setup lang="ts">
import { formatDate, statuses } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'

defineProps<{ entry: Declaration }>()
</script>

<template>
  <div class="grid gap-3 text-sm sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] sm:items-start sm:gap-6">
    <div class="min-w-0">
      <NuxtLink :to="`/d/${entry.number}`" class="block font-display text-lg font-bold break-words hover:underline">{{ entry.title }}</NuxtLink>
      <p class="muted mt-1 break-words">{{ entry.name }} · {{ entry.kind }} · {{ entry.version }}</p>
    </div>
    <div class="min-w-0">
      <p class="font-bold break-words" :style="{ color: entry.tasks.length ? 'var(--ochre)' : 'var(--green)' }">{{ entry.signature }}</p>
      <p class="muted mt-1 break-words">{{ entry.scope || 'Cała praca' }}</p>
    </div>
    <div class="muted flex flex-wrap gap-2 text-xs sm:flex-col sm:items-end sm:gap-1">
      <span class="font-mono">{{ entry.number }}</span>
      <span>{{ statuses[entry.status] ?? 'Brak informacji o statusie' }} · {{ formatDate(entry.issuedAt) }}</span>
      <span v-if="entry.demo" class="font-mono">Przykład</span>
    </div>
  </div>
</template>
