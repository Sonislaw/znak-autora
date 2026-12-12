<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { badgeSvg, svgUrl } from '~/utils/znak'

const props = defineProps<{ entry: Declaration, draft?: 'demo' | 'public' }>()
const image = shallowRef<{ src: string, height: number }>()
const description = computed(() => {
  const { entry, draft } = props
  return [
    entry.title, `${copy.statement.by}: ${entry.name}`, `${entry.kind} · ${entry.version}`, entry.signature,
    `${copy.statement.scope}: ${entry.scope || copy.statement.whole}`,
    ...(entry.scope ? [`${copy.statement.exclude}: ${entry.exclude}`] : []),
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
      <img src="/znak-autora.svg" alt="" width="24" height="24">
      Znak Autora
    </div>
    <p class="mt-4 font-mono text-xs">{{ draft ? 'PODGLĄD' : entry.number }}</p>
    <p class="mt-2 text-xl font-bold">{{ entry.signature }}</p>
    <p class="mt-2 text-sm">{{ copy.statement.scope }} · {{ entry.scope || copy.statement.whole }}</p>
    <p v-if="entry.scope" class="mt-1 text-sm">{{ copy.statement.exclude }} · {{ entry.exclude }}</p>
    <p v-if="draft" class="mt-1 text-sm">{{ draft === 'public' ? copy.availability.publicQr : copy.availability.demoQr }}</p>
    <p class="mt-4 font-display">{{ entry.title }}</p>
  </div>
</template>
