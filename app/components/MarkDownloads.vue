<script setup lang="ts">
const props = defineProps<{ code: string }>()
const { pl } = useAppConfig()
const t = pl.entry
const origin = new URL(useRuntimeConfig().public.siteUrl).origin
const source = '/api/marks/' + props.code
const width = ref(160)
const markup = computed(() => '<a href="' + origin + '/d/' + props.code + '"><img src="' + origin
  + '/znak/' + props.code + '.svg" alt="' + t.markAlt + '" width="' + width.value + '"></a>')
const field = useTemplateRef('field')
const failed = ref(false)
const attempt = ref(0)
const copyState = ref<'ready' | 'copied' | 'manual'>('ready')
let reset: ReturnType<typeof setTimeout>
onBeforeUnmount(() => clearTimeout(reset))
watch(width, () => { copyState.value = 'ready' })

async function copyCode() {
  clearTimeout(reset)
  const html = markup.value
  try {
    await navigator.clipboard.writeText(html)
  } catch {
    field.value?.focus()
    field.value?.select()
    copyState.value = 'manual'
    try {
      if (!document.execCommand('copy')) return
    } catch { return }
  }
  if (markup.value !== html) return
  copyState.value = 'copied'
  reset = setTimeout(() => { copyState.value = 'ready' }, 2500)
}
</script>

<template>
  <aside class="badge-panel embed" aria-labelledby="download-title embed-title">
    <h2 id="download-title">{{ t.downloadTitle }}</h2>
    <p class="instruction">{{ t.downloadHelp }}</p>
    <div class="downloads">
      <a class="button compact secondary" :href="source" :download="code + '.svg'">{{ t.download }} SVG</a>
      <a class="button compact secondary" :href="source + '?format=png'" :download="code + '.png'">{{ t.download }} PNG</a>
    </div>
    <NuxtLink class="text-link photo-link" :to="{ path: '/narzedzie', query: { kod: code } }">
      <UIcon name="i-lucide-image-plus" aria-hidden="true" /> {{ pl.photo.title }}
    </NuxtLink>
    <h2 id="embed-title">{{ t.badge }}</h2>
    <p class="instruction">{{ t.embedHelp }}</p>
    <div class="preview-row">
      <div v-if="failed">
        <p role="alert">{{ t.downloadError }}</p>
        <button type="button" class="button compact" @click="attempt++; failed = false">{{ pl.listing.retry }}</button>
      </div>
      <img
        v-else :src="attempt ? source + '?v=' + attempt : source" :alt="t.markAlt + ' ' + code"
        :width="width" :height="Math.round(width * 44.75 / 37)" @error="failed = true"
      >
      <div class="widths" role="group" aria-labelledby="embed-width">
        <span id="embed-width">{{ t.width }}</span>
        <button
          v-for="size of [120, 160, 220]" :key="size" type="button"
          :aria-pressed="width === size" @click="width = size"
        >{{ size }} px</button>
      </div>
    </div>
    <label class="code-field">
      {{ t.html }}
      <textarea ref="field" rows="5" spellcheck="false" readonly :value="markup" @focus="field?.select()" />
    </label>
    <button type="button" class="button copy-code" @click="copyCode">
      <UIcon :name="copyState === 'copied' ? 'i-lucide-check' : 'i-lucide-copy'" aria-hidden="true" />
      <span aria-live="polite">{{ copyState === 'copied' ? t.codeCopied : t.copyCode }}</span>
    </button>
    <p v-if="copyState === 'manual'" role="status">{{ t.manual }}</p>
  </aside>
</template>

<style scoped>
.embed {
  position: static;
  min-width: 0;
  gap: .9rem;
  grid-template-columns: minmax(0, 1fr);
  container-type: inline-size;
}

.embed h2 {
  text-wrap: balance;
}

.instruction {
  text-wrap: pretty;
}

.preview-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 7.5rem;
  align-items: center;
  width: 100%;
  gap: 1.25rem;
  min-height: 16.625rem;
}

.widths, .code-field {
  display: grid;
  gap: .45rem;
  font-size: .9rem;
  font-weight: 650;
}

.widths button {
  min-height: 2.75rem;
  border: 1px solid #839789;
  border-radius: 2rem;
  color: var(--pine);
}

.widths button:hover {
  background: #e4e6d3;
}

.widths button[aria-pressed="true"] {
  background: var(--pine);
  color: white;
  border-color: var(--pine);
}

.code-field, .copy-code {
  width: 100%;
}

.code-field {
  text-align: left;
}

.code-field textarea {
  width: 100%;
  min-width: 0;
  padding: .8rem;
  background: white;
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: .65rem;
  font: .8125rem / 1.5 monospace;
  resize: vertical;
  overflow-wrap: anywhere;
  field-sizing: content;
  min-height: 6rem;
}

.downloads {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
}

.photo-link {
  width: 100%;
  font-weight: 600;
  color: var(--pine);
  padding-bottom: 1.5rem;
  margin-bottom: .6rem;
  border-bottom: 1px solid var(--line);
}

.photo-link .iconify {
  margin-right: .25rem;
}

#embed-title {
  scroll-margin-top: 1.5rem;
}

.downloads .button {
  padding-inline: .5rem;
}

@container (width < 23rem) {
  .preview-row {
    grid-template-columns: minmax(0, 1fr);
    min-height: auto;
  }

  .widths {
    grid-template-columns: repeat(3, 1fr);
    gap: .4rem;
  }

  .widths span {
    grid-column: 1 / -1;
  }
}
</style>
