<script setup lang="ts">
import { corners, sizes, decodePhoto, exportPhoto, markLayout, paintPhoto } from '~/lib/photo'
import { PhotoError } from '~/lib/photo-source'
import type { PhotoIssue } from '~/lib/photo-source'
import type { Corner, MarkSize, Photo, PhotoFormat, PhotoSettings } from '~/lib/photo'

definePageMeta({ path: '/narzedzie' })
const { pl } = useAppConfig()
const t = pl.photo
usePublicPage({ path: '/narzedzie', title: t.title, description: t.description })

const { code, input, mark, status, revalidate, retry } = usePhotoMark()
const codeField = useTemplateRef('codeField')
const touched = ref(false)
const warning = computed(() => {
  if (status.value === 'invalid' && (touched.value || code.value.length >= 15)) return t.errors.invalid
  if (status.value === 'inactive' || status.value === 'unavailable') return t.errors[status.value]
  return ''
})

const picker = useTemplateRef('picker')
const preview = useTemplateRef('preview')
const photo = shallowRef<Photo>()
const reading = ref(false)
const dragging = ref(false)
const saving = ref(false)
const downloaded = ref(false)
const readError = ref<PhotoIssue>()
const renderError = ref(false)
const saveError = ref(false)
const corner = ref<Corner>('bottomRight')
const size = ref<MarkSize>('medium')
const format = ref<PhotoFormat>('jpg')
const settings = computed<PhotoSettings>(() => ({
  corner: corner.value, size: size.value, format: format.value,
}))
const tooSmall = computed(() => photo.value && !markLayout(photo.value, settings.value))
const ready = computed(() => photo.value && mark.value && !tooSmall.value && !renderError.value && !saving.value)
let selection = 0

function releasePhoto() {
  selection++
  photo.value?.close()
  photo.value = undefined
  readError.value = undefined
  reading.value = false
}

async function chooseFile(file?: File) {
  dragging.value = false
  if (!file || saving.value) return
  releasePhoto()
  const current = selection
  reading.value = true
  try {
    const loaded = await decodePhoto(file)
    if (selection === current) photo.value = loaded
    else loaded.close()
  } catch (error) {
    if (selection === current) {
      readError.value = error instanceof PhotoError ? error.issue : error instanceof RangeError ? 'tooLarge' : 'decode'
    }
  } finally {
    if (selection === current) reading.value = false
  }
}

async function picked(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  await chooseFile(file)
  if (field.files?.[0] === file) field.value = ''
}

onBeforeUnmount(releasePhoto)

watch([photo, settings, mark], () => {
  downloaded.value = saveError.value = renderError.value = false
  if (!preview.value || !photo.value) return
  try {
    paintPhoto(preview.value, photo.value, mark.value?.image, settings.value)
  } catch {
    renderError.value = true
  }
}, { flush: 'post' })

async function download() {
  if (!ready.value || !photo.value) return
  const original = photo.value
  saving.value = true
  downloaded.value = saveError.value = false
  try {
    const checked = await revalidate()
    if (!checked) {
      saving.value = false
      await nextTick()
      codeField.value?.focus()
      return
    }
    if (original !== photo.value) return
    const blob = await exportPhoto(original, checked.image, settings.value)
    if (original !== photo.value || mark.value !== checked) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'znak-autora-' + checked.entry.code + '.' + format.value
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    downloaded.value = true
  } catch {
    saveError.value = true
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="wrap photo-tool">
    <h1>{{ t.title }}</h1>
    <p class="lead">{{ t.intro }}</p>

    <div class="photo-editor">
      <div class="field lookup">
        <label for="photo-code">{{ pl.entry.code }}</label>
        <input
          id="photo-code" ref="codeField" v-model="input" type="text" placeholder="ZA-XXXXXXXXXXXX" autocomplete="off"
          autocapitalize="characters" :spellcheck="false" :disabled="saving" :aria-invalid="!!warning"
          aria-describedby="code-feedback" @blur="touched = true; input = code"
        >
        <div id="code-feedback" aria-live="polite">
          <p v-if="warning" class="problem">
            {{ warning }}
            <button v-if="status === 'unavailable'" type="button" class="text-link" @click="retry">{{ pl.listing.retry }}</button>
          </p>
          <p v-else-if="status === 'checking'">{{ t.checking }}</p>
          <p v-else-if="mark" class="confirmed">
            <UIcon name="i-lucide-circle-check" role="img" :aria-label="t.found" />
            <NuxtLink class="text-link" :to="'/d/' + code" target="_blank" rel="noopener">
              {{ mark.entry.title }} — {{ mark.entry.author }}
            </NuxtLink>
          </p>
          <p v-else>{{ t.noCode }} <NuxtLink class="text-link" to="/deklaracja">{{ pl.declare }}</NuxtLink></p>
        </div>
      </div>

      <section class="photo-stage" aria-labelledby="preview-title">
        <div id="photo-privacy" class="privacy">
          <UIcon name="i-lucide-lock-keyhole" aria-hidden="true" />
          <p><strong>{{ t.privacy }}.</strong> {{ t.privacyNote }}</p>
        </div>
        <div class="preview-header">
          <h2 id="preview-title">{{ t.preview }}</h2>
          <div v-if="photo" class="file-actions">
            <button type="button" class="text-link" :disabled="saving" @click="picker?.click()">{{ t.replace }}</button>
            <button type="button" :aria-label="t.remove" :title="t.remove" :disabled="saving" @click="releasePhoto">
              <UIcon name="i-lucide-trash-2" aria-hidden="true" />
            </button>
          </div>
        </div>
        <input
          ref="picker" hidden type="file" :aria-label="t.choose" :disabled="saving"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" @change="picked"
        >
        <div
          class="photo-surface" :class="{ dragging }" @dragover.prevent="dragging = true"
          @dragleave.self="dragging = false" @drop.prevent="chooseFile($event.dataTransfer?.files[0])"
        >
          <canvas v-if="photo" ref="preview" role="img" :aria-label="t.preview" />
          <button
            v-else type="button" class="choose-photo" :disabled="reading" :aria-label="t.choose"
            aria-describedby="photo-privacy" @click="picker?.click()"
          >
            <UIcon name="i-lucide-image-plus" aria-hidden="true" />
            <span class="button" aria-live="polite">{{ reading ? t.reading : t.choose }}</span>
            <span class="drop-hint">{{ t.drop }}</span>
            <small>{{ t.formats }}</small>
          </button>
        </div>
        <p v-if="readError" role="alert" class="problem">{{ t.errors[readError] }}</p>
        <p v-else-if="tooSmall" role="alert" class="problem">{{ t.errors.small }}</p>
        <p v-else-if="renderError" role="alert" class="problem">{{ t.errors.export }}</p>
        <p v-else-if="photo" class="fine resolution">{{ t.original }} · {{ photo.width }} × {{ photo.height }} px</p>
      </section>

      <div class="adjustments">
        <fieldset :disabled="saving">
          <legend>{{ t.corner }}</legend>
          <div class="choices positions">
            <label v-for="position in corners" :key="position">
              <input v-model="corner" type="radio" name="corner" :value="position">
              <span class="corner-icon" :data-position="position" aria-hidden="true" />
              {{ t.corners[position] }}
            </label>
          </div>
        </fieldset>
        <fieldset :disabled="saving">
          <legend>{{ t.size }}</legend>
          <div class="choices">
            <label v-for="scale in sizes" :key="scale">
              <input v-model="size" type="radio" name="size" :value="scale">
              {{ t.sizes[scale] }}
            </label>
          </div>
        </fieldset>
        <fieldset class="file-format" :disabled="saving">
          <legend>{{ t.format }}</legend>
          <div class="choices">
            <label><input v-model="format" type="radio" name="format" value="png">PNG</label>
            <label><input v-model="format" type="radio" name="format" value="jpg">JPG</label>
          </div>
        </fieldset>
        <div>
          <button class="button download-photo" type="button" :disabled="!ready" @click="download">
            <UIcon name="i-lucide-download" aria-hidden="true" />
            {{ saving ? t.downloading : t.download }}
          </button>
          <p v-if="saveError" role="alert" class="problem">{{ t.errors.export }}</p>
          <p v-if="downloaded" role="status" class="tip">
            {{ t.downloaded }}
            <NuxtLink class="text-link" :to="'/d/' + code + '#embed-title'">{{ t.html }}</NuxtLink>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.photo-tool {
  padding-block: clamp(2.5rem, 5vw, 4.5rem) var(--section);
}

.photo-tool h1 {
  font-size: clamp(2.65rem, 5vw, 4.25rem);
}

.lead {
  max-width: 51rem;
  margin-top: 1rem;
}

.photo-editor {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(23rem, 1fr);
  grid-template-areas: "preview code" "preview options";
  align-items: start;
  gap: 1.25rem clamp(2rem, 5vw, 5rem);
  margin-top: clamp(2rem, 4vw, 3.25rem);
}

.lookup {
  grid-area: code;
}

#photo-code {
  text-transform: uppercase;
  letter-spacing: .05em;
}

#code-feedback, .privacy, .tip, .resolution, .problem {
  margin-top: .55rem;
  color: var(--muted);
  font-size: .925rem;
  overflow-wrap: anywhere;
}

.problem {
  color: #802c23;
  font-weight: 600;
}

#code-feedback .problem {
  margin: 0;
}

.confirmed, .privacy {
  display: flex;
  gap: .55rem;
  color: var(--pine);
}

.confirmed .iconify, .privacy .iconify {
  margin-top: .18rem;
}

.photo-stage {
  grid-area: preview;
  min-width: 0;
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 1.5rem;
}

.preview-header, .file-actions {
  display: flex;
  align-items: center;
}

.preview-header {
  justify-content: space-between;
  margin-bottom: .85rem;
}

.preview-header h2 {
  font-size: clamp(1.75rem, 2.3vw, 2.125rem);
}

.file-actions {
  font-size: .925rem;
  gap: .6rem;
}

.file-actions button {
  min-height: 2.75rem;
  min-width: 2.75rem;
}

.photo-surface {
  display: grid;
  place-items: center;
  background: var(--light);
  border: 1px solid var(--line);
  border-radius: .75rem;
  overflow: hidden;
}

.photo-surface:has(.choose-photo) {
  border: 1px dashed #839789;
}

.photo-surface.dragging, .photo-surface:has(.choose-photo:is(:hover, :focus-visible)) {
  background: #e8edde;
  border-color: var(--pine);
}

.photo-surface.dragging {
  outline: 2px solid var(--pine);
}

.choose-photo > *, .photo-surface.dragging > * {
  pointer-events: none;
}

.choose-photo {
  display: grid;
  width: 100%;
  justify-items: center;
  align-content: center;
  min-height: clamp(20rem, 30vw, 26rem);
  padding: 1.25rem;
  gap: .6rem;
}

.choose-photo:focus-visible {
  outline-offset: -5px;
}

.choose-photo .iconify {
  font-size: 2.5rem;
  color: var(--pine);
  margin-bottom: .75rem;
}

.photo-surface canvas {
  display: block;
  max-width: 100%;
  max-height: min(58svh, 36rem);
  width: auto;
  height: auto;
}

.privacy {
  order: 1;
  margin-top: 1rem;
}

.adjustments {
  grid-area: options;
  display: grid;
  gap: 1.35rem;
}

fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

legend {
  padding: 0;
  margin-bottom: .55rem;
  font: 650 1rem / 1.5 var(--sans);
  color: var(--ink);
  letter-spacing: normal;
}

.choices {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: .5rem;
}

.positions {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-flow: row;
}

.choices label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: .55rem;
  text-align: center;
  min-height: 2.875rem;
  border-radius: .5rem;
  border: 1px solid #a6a790;
  font-size: .9375rem;
  font-weight: 550;
  background: var(--light);
  color: var(--pine);
  cursor: pointer;
}

.choices input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.choices label:hover {
  background: #e8edde;
}

.choices label:has(:checked) {
  background: var(--pine);
  border-color: var(--pine);
  color: white;
}

.choices label:has(:focus-visible) {
  outline: 3px solid #a46818;
  outline-offset: 3px;
}

.corner-icon {
  display: grid;
  flex: none;
  width: 1.2rem;
  height: 1rem;
  border: 1px solid currentcolor;
  border-radius: .15rem;
  padding: 2px;
}

.corner-icon::before {
  content: "";
  width: .32rem;
  height: .32rem;
  background: currentcolor;
}

[data-position="topRight"] { justify-items: end; }
[data-position="bottomLeft"] { align-items: end; }
[data-position="bottomRight"] { place-items: end; }

.download-photo {
  width: 100%;
  padding-inline: .75rem;
}

.download-photo:disabled {
  cursor: not-allowed;
  opacity: .6;
}

@media (width <= 53rem) {
  .photo-editor {
    max-width: 36rem;
    margin-inline: auto;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "code" "preview" "options";
    row-gap: 1.75rem;
  }

  .photo-stage {
    position: static;
  }

  .privacy {
    order: 0;
    margin: 0 0 1.25rem;
  }

  .choose-photo {
    min-height: 13.5rem;
  }

  .drop-hint {
    display: none;
  }

  .photo-surface canvas {
    max-height: 42svh;
  }
}

@media (width <= 24rem) {
  .choices label {
    gap: .4rem;
    font-size: .875rem;
  }
}
</style>
