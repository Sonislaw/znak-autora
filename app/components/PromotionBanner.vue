<script setup lang="ts">
import { promotionPath } from '#shared/promotions'
import type { banners } from '#shared/promotions'

const props = defineProps<{ asset: typeof banners[number] }>()
const { pl } = useAppConfig()
const t = pl.materials
const size = props.asset.width + ' × ' + props.asset.height
const path = promotionPath(props.asset)
// Embeds always use the permanent public host, including when copied from a preview.
const origin = 'https://znakautora.pl'
const markup = '<a href="' + origin + '"><img src="' + origin + path + '" width="' + props.asset.width
  + '" height="' + props.asset.height + '" alt="' + t.alt + '" style="display:block;max-width:100%;height:auto;border:0"></a>'
const fallback = useTemplateRef('fallback')
const manual = ref(false)
const copied = ref(false)
let reset: ReturnType<typeof setTimeout>
onBeforeUnmount(() => clearTimeout(reset))

async function copy() {
  clearTimeout(reset)
  manual.value = false
  copied.value = false
  try {
    await navigator.clipboard.writeText(markup)
  } catch {
    manual.value = true
    await nextTick()
    fallback.value?.focus()
    fallback.value?.select()
    try {
      if (!document.execCommand('copy')) return
    } catch { return }
    manual.value = false
  }
  copied.value = true
  reset = setTimeout(() => { copied.value = false }, 2500)
}
</script>

<template>
  <figure class="banner">
    <div class="banner-preview">
      <img :src="path" :width="asset.width" :height="asset.height" :alt="t.alt" loading="lazy">
    </div>
    <figcaption>
      <h3>{{ t.banner }} {{ size }}</h3>
      <div class="options">
        <a class="button secondary compact" :href="path" :download="'znak-autora-' + path.split('/').pop()" :aria-label="t.download + ' — ' + t.banner + ' ' + size">
          <UIcon name="i-lucide-download" /> {{ t.download }}
        </a>
        <button type="button" class="copy" @click="copy" :aria-label="(copied ? t.copied : t.copy) + ' — ' + size">
          <UIcon :name="copied ? 'i-lucide-check' : 'i-lucide-copy'" />
          <span aria-live="polite">{{ copied ? t.copied : t.copy }}</span>
        </button>
      </div>
      <label v-if="manual" class="manual">
        <span role="status">{{ t.manual }}</span>
        <textarea ref="fallback" readonly :value="markup" rows="5" spellcheck="false" @focus="fallback?.select()" />
      </label>
    </figcaption>
  </figure>
</template>

<style scoped>
.banner {
  display: grid;
  grid-template-columns: minmax(0, 2.12fr) minmax(19rem, 1fr);
  align-items: center;
  gap: clamp(1.5rem, 4vw, 3.5rem);
  padding-block: 2rem;
  border-top: 1px solid var(--line);
}

.banner-preview {
  display: grid;
  justify-items: center;
  min-width: 0;
}

.banner-preview img {
  min-width: 0;
}

.options, .copy {
  display: flex;
  align-items: center;
}

.options {
  gap: .75rem 1.3rem;
  flex-wrap: wrap;
  margin-top: 1.1rem;
}

.options .button {
  padding-inline: 1rem;
}

.copy {
  gap: .5rem;
  min-height: 2.75rem;
  font-size: .9375rem;
  font-weight: 650;
  color: var(--pine);
}

.copy:hover {
  text-decoration: underline;
  text-underline-offset: .25rem;
}

.manual {
  display: block;
  margin-top: .8rem;
  font-size: .875rem;
}

.manual textarea {
  margin-top: .5rem;
  max-width: 100%;
  width: 100%;
  background: var(--light);
  padding: .6rem;
  border: 1px solid var(--line);
  border-radius: .5rem;
  font: .85rem / 1.5 monospace;
  resize: vertical;
}

@media (width <= 55rem) {
  .banner {
    grid-template-columns: minmax(0, 1fr);
    text-align: center;
  }

  .options {
    justify-content: center;
  }
}
</style>
