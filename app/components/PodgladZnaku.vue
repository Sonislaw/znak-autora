<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import { joinParts, partLabel, processSummaries, publicExclusions, publicScopeLabel } from '#shared/formularz'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { badgeSvg, svgUrl } from '~/utils/znak'

const props = defineProps<{ entry: Declaration, draft?: 'demo' | 'public' }>()
const image = shallowRef<{ src: string, height: number }>()
const excluded = computed(() => joinParts(publicExclusions(props.entry)))
const description = computed(() => {
  const { entry, draft } = props
  const describedParts = joinParts(entry.snapshot?.included.map(partLabel) ?? [])
  return [
    entry.title, `${copy.statement.by}: ${entry.name}`, `${entry.kind} · ${entry.version}`, entry.signature,
    `${copy.statement.scope}: ${publicScopeLabel(entry)}`,
    ...((entry.extent === 'all' || entry.snapshot?.subject) && describedParts ? [describedParts] : []),
    ...(excluded.value ? [`${copy.statement.exclude}: ${entry.snapshot ? excluded.value : entry.exclude}`] : []),
    ...processSummaries(entry.snapshot).map(item => `${item.label} — ${item.signature}`),
    ...(draft ? [draft === 'public' ? copy.availability.publicQr : copy.availability.demoQr] : [entry.number]),
  ].join('. ')
})

function render() {
  try {
    const art = badgeSvg(props.entry, props.draft)
    image.value = { src: svgUrl(art.svg), height: art.height }
  } catch {
    image.value = undefined
  }
}

onMounted(() => watch(() => [props.entry, props.draft], render, { immediate: true }))
</script>

<template>
  <img
    v-if="image"
    class="block h-auto w-full rounded-sm"
    :src="image.src"
    :alt="description"
    width="1160"
    :height="image.height"
  >
  <div v-else class="rounded-sm border border-default bg-white p-5 text-forest-950 sm:p-8">
    <div class="flex items-center gap-2 font-display text-xl font-bold">
      <img src="/znak-autora.svg?v=2" alt="" width="38" height="20" class="h-auto shrink-0">
      Znak Autora
    </div>
    <p class="mt-4 font-mono text-xs">{{ draft ? 'PODGLĄD' : entry.number }}</p>
    <p class="mt-2 text-xl font-bold">{{ entry.signature }}</p>
    <p class="mt-2 text-sm">{{ copy.statement.scope }} · {{ publicScopeLabel(entry) }}</p>
    <p v-if="entry.snapshot?.subject && entry.scope" class="mt-1 text-sm">{{ entry.scope }}</p>
    <p v-if="excluded" class="mt-1 text-sm">{{ copy.statement.exclude }} · {{ excluded }}</p>
    <p v-if="draft" class="mt-1 text-sm">{{ draft === 'public' ? copy.availability.publicQr : copy.availability.demoQr }}</p>
    <p class="mt-4 font-display">{{ entry.title }}</p>
  </div>
</template>
