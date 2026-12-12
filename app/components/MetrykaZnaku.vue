<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

defineProps<{ entry: Declaration, showTitle?: boolean }>()
</script>

<template>
  <dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
    <div v-if="showTitle" class="sm:col-span-2">
      <dt class="font-bold">Tytuł</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ entry.title }}</dd>
    </div>
    <div>
      <dt class="font-bold">{{ copy.statement.by }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ entry.name }}</dd>
    </div>
    <div>
      <dt class="font-bold">Rodzaj i wersja</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ entry.kind }} · {{ entry.version }}</dd>
    </div>
    <div>
      <dt class="font-bold">{{ copy.statement.scope }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ entry.scope || copy.statement.whole }}</dd>
    </div>
    <div v-if="entry.scope">
      <dt class="font-bold">{{ copy.statement.exclude }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ entry.exclude }}</dd>
    </div>
  </dl>
</template>
