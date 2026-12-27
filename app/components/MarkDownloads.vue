<script setup lang="ts">
const props = defineProps<{ code: string }>()
const { pl } = useAppConfig()
// A cached mark from before a domain change may still encode the previous URL.
const site = new URL(useRuntimeConfig().public.siteUrl)
const source = '/api/marks/' + props.code + '?site=' + encodeURIComponent(site.origin)
const image = ref<HTMLImageElement>()
const failed = ref(false)
const converting = ref(false)
const downloadFailed = ref(false)
const attempt = ref(0)

async function downloadPng() {
  if (!image.value || converting.value) return
  downloadFailed.value = false
  converting.value = true
  try {
    await image.value.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.value.naturalWidth * 2
    canvas.height = image.value.naturalHeight * 2
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    context.drawImage(image.value, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNG conversion failed')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = props.code + '.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  } catch {
    downloadFailed.value = true
  } finally {
    converting.value = false
  }
}

function retry() {
  attempt.value++
  failed.value = false
}
</script>

<template>
  <aside class="badge-panel">
    <h2>{{ pl.entry.badge }}</h2>
    <template v-if="failed">
      <p role="alert">{{ pl.entry.downloadError }}</p>
      <button type="button" class="button compact" @click="retry">{{ pl.listing.retry }}</button>
    </template>
    <template v-else>
      <img ref="image" :src="attempt ? source + '&v=' + attempt : source" :alt="pl.entry.badge + ' ' + code" width="260" height="314" @error="failed = true">
      <p>{{ pl.entry.svgHelp }}</p>
      <div class="downloads">
        <a class="button compact" :href="source" :download="code + '.svg'">{{ pl.entry.download }} SVG</a>
        <button type="button" class="button compact secondary" :disabled="converting" @click="downloadPng">
          {{ converting ? pl.entry.wait : pl.entry.download + ' PNG' }}
        </button>
      </div>
      <p v-if="downloadFailed" class="error" role="alert">{{ pl.entry.downloadError }}</p>
    </template>
  </aside>
</template>
