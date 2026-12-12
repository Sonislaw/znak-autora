<script setup lang="ts">
import { declarationText } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { badgePng, badgeSvg, downloadFile } from '~/utils/znak'

const props = defineProps<{ entry: Declaration }>()
const message = ref('')
const error = ref('')
const converting = ref(false)
const manual = ref(false)
const manualText = ref<HTMLTextAreaElement>()
const text = computed(() => declarationText(props.entry))

async function download(format: 'png' | 'svg' | 'txt') {
  if (converting.value) return
  error.value = ''
  converting.value = format === 'png'
  try {
    const name = `znak-autora-${props.entry.number}.${format}`
    if (format === 'png') downloadFile(await badgePng(props.entry), name)
    if (format === 'svg') downloadFile(new Blob([badgeSvg(props.entry).svg], { type: 'image/svg+xml;charset=utf-8' }), name)
    if (format === 'txt') downloadFile(new Blob(['\ufeff', text.value], { type: 'text/plain;charset=utf-8' }), name)
    message.value = `Przygotowano plik ${format.toUpperCase()}.`
  } catch {
    error.value = `Nie udało się przygotować ${format.toUpperCase()}. Spróbuj ponownie.`
  } finally {
    converting.value = false
  }
}

async function copyText() {
  try {
    await navigator.clipboard.writeText(text.value)
    message.value = 'Skopiowano deklarację.'
  } catch {
    manual.value = true
    await nextTick()
    manualText.value?.select()
    message.value = 'Zaznaczyliśmy tekst deklaracji. Możesz go teraz skopiować.'
  }
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-2">
      <UButton icon="i-lucide-download" :loading="converting" @click="download('png')">{{ copy.account.png }}</UButton>
      <UButton variant="outline" :disabled="converting" @click="download('svg')">{{ copy.account.svg }}</UButton>
      <UButton variant="outline" :disabled="converting" @click="download('txt')">{{ copy.account.txt }}</UButton>
      <UButton variant="ghost" icon="i-lucide-copy" @click="copyText">Kopiuj tekst</UButton>
    </div>
    <p v-if="message" class="muted text-sm" role="status">{{ message }}</p>
    <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>
    <textarea
      v-if="manual"
      ref="manualText"
      :value="text"
      aria-label="Tekst deklaracji do skopiowania"
      readonly
      rows="5"
      class="w-full rounded-lg border border-default p-3"
    />
  </div>
</template>
