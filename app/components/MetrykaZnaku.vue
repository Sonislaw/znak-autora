<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import { partLabel, processSummaries, publicExclusions } from '#shared/formularz'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

const props = defineProps<{ entry: Declaration, showTitle?: boolean }>()
const processes = computed(() => processSummaries(props.entry.snapshot))
const excluded = computed(() => publicExclusions(props.entry))
</script>

<template>
  <div class="space-y-4">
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
    <div :class="entry.snapshot ? 'sm:col-span-2' : undefined">
      <dt class="font-bold">{{ entry.snapshot?.subject ? 'Przedmiot deklaracji' : copy.statement.scope }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">
        <template v-if="entry.snapshot?.subject">{{ entry.snapshot.subject.label }}</template>
        <template v-else-if="entry.extent === 'all'">{{ copy.statement.whole }}</template>
        <template v-if="entry.snapshot?.included.length">
          <ul class="mt-1 list-disc space-y-0.5 ps-4" aria-label="Części objęte deklaracją">
            <li v-for="part in entry.snapshot.included" :key="part.id">{{ partLabel(part) }}</li>
          </ul>
        </template>
        <template v-else-if="entry.extent === 'part'">{{ entry.scope }}</template>
      </dd>
    </div>
    <div v-if="excluded.length" :class="entry.snapshot ? 'sm:col-span-2' : undefined">
      <dt class="font-bold">{{ copy.statement.exclude }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">
        <ul v-if="entry.snapshot" class="list-disc space-y-0.5 ps-4" aria-label="Części poza deklaracją">
          <li v-for="part in excluded" :key="part">{{ part }}</li>
        </ul>
        <template v-else>{{ entry.exclude }}</template>
      </dd>
    </div>
    <div v-for="detail in entry.snapshot?.details" :key="detail.id">
      <dt class="font-bold">{{ detail.label }}</dt>
      <dd class="muted mt-1 [overflow-wrap:anywhere]">{{ detail.value }}</dd>
    </div>
  </dl>
  <section v-if="processes.length" class="space-y-2 border-t border-default pt-4 text-sm">
    <h3 class="font-bold">Jak powstały poszczególne części</h3>
    <dl class="space-y-2">
      <div v-for="item in processes" :key="item.label" class="[overflow-wrap:anywhere]">
        <dt class="font-semibold">{{ item.label }}</dt>
        <dd class="muted">{{ item.signature }}</dd>
      </div>
    </dl>
  </section>
  </div>
</template>
