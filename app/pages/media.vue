<script setup lang="ts">
import { methods } from '#shared/registry'

definePageMeta({ path: '/dla-mediow' })
const { pl } = useAppConfig()
const media = pl.media
usePublicPage({
  path: '/dla-mediow', title: pl.seo.media, description: media.description, image: '/media/social-preview.jpg',
})

const assets = [
  { title: media.logo, file: 'author-mark-green', width: 574, height: 298, svg: '/images/author-mark-green.svg' },
  { title: media.sample, file: 'author-mark-qr', width: 888, height: 1074, svg: '/images/author-mark-qr.svg' },
  { title: pl.home, file: 'homepage', width: 640, height: 364 },
  { title: media.record, file: 'registry-entry', width: 640, height: 650 },
]

const quote = useTemplateRef('quote')
const copied = ref(false)
const manualCopy = ref(false)
let reset: ReturnType<typeof setTimeout>
onBeforeUnmount(() => clearTimeout(reset))

async function copyText() {
  const block = quote.value
  if (!block) return
  const text = Array.from(block.querySelectorAll('p'), paragraph => paragraph.textContent).join('\n\n')
  clearTimeout(reset)
  copied.value = false
  manualCopy.value = false
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    reset = setTimeout(() => { copied.value = false }, 2500)
  } catch {
    window.getSelection()?.selectAllChildren(block)
    manualCopy.value = true
  }
}
</script>

<template>
  <article class="media-page">
    <header class="wrap about-intro">
      <div>
        <h1>{{ media.title }}</h1>
        <p class="subtitle">{{ pl.title }}</p>
        <p class="lead">{{ media.intro }}</p>
      </div>
      <AuthorIllustration />
    </header>

    <section class="panel">
      <div class="wrap media-row">
        <div>
          <h2>{{ pl.about }} <span>{{ media.quoteLabel }}</span></h2>
          <button type="button" class="button secondary compact" @click="copyText">
            <UIcon :name="copied ? 'i-lucide-check' : 'i-lucide-copy'" />
            <span aria-live="polite">{{ copied ? media.copied : media.copy }}</span>
          </button>
          <p v-if="manualCopy" class="fine" role="status">{{ media.manualCopy }}</p>
        </div>
        <div ref="quote" class="quote">
          <p>{{ pl.name }} (<a class="text-link" href="https://znakautora.pl/">znakautora.pl</a>) {{ media.project }}</p>
          <p>{{ media.origin }}</p>
        </div>
        <figure class="founder-profile">
          <FounderPortrait alt="" />
          <figcaption>
            <strong>{{ pl.legal.contact }}</strong>
            {{ media.founderRole }}
          </figcaption>
        </figure>
      </div>
    </section>

    <div class="wrap">
      <section class="media-row">
        <h2>{{ media.categoriesTitle }}</h2>
        <ul>
          <li v-for="method in methods" :key="method">
            <strong>{{ pl.methods[method].title }}</strong> — {{ media.categories[method] }}
          </li>
        </ul>
      </section>
      <section class="media-row">
        <h2>{{ media.limitsTitle }}</h2>
        <p>{{ media.limits }}</p>
      </section>
      <section class="media-row">
        <h2>{{ pl.landing.how }}</h2>
        <div>
          <ol>
            <li v-for="step in media.steps" :key="step">{{ step }}</li>
          </ol>
          <p>
            {{ media.photoIntro }}
            <NuxtLink class="text-link" to="/narzedzie">{{ media.photoLink }}</NuxtLink>
            {{ media.photoEnd }}
          </p>
          <p>{{ media.free }}</p>
        </div>
      </section>
    </div>

    <section class="panel">
      <div class="wrap media-row">
        <h2>{{ media.materialsTitle }}</h2>
        <p>{{ media.materials }}</p>
        <div class="materials">
          <figure v-for="asset in assets" :key="asset.file">
            <div class="preview">
              <img
                :src="asset.svg || '/media/' + asset.file + '-preview.webp'"
                :width="asset.width" :height="asset.height" alt="" loading="lazy"
              >
            </div>
            <figcaption>{{ asset.title }}</figcaption>
            <div class="formats">
              <a
                v-if="asset.svg" class="button secondary compact" :href="asset.svg"
                :download="'znak-autora-' + asset.file + '.svg'" :aria-label="pl.entry.download + ' SVG — ' + asset.title"
              >
                <UIcon name="i-lucide-download" /> SVG
              </a>
              <a
                class="button secondary compact" :href="'/media/' + asset.file + '.png'"
                :download="'znak-autora-' + asset.file + '.png'" :aria-label="pl.entry.download + ' PNG — ' + asset.title"
              >
                <UIcon name="i-lucide-download" /> PNG
              </a>
            </div>
          </figure>
        </div>
      </div>
    </section>

    <section class="wrap media-row">
      <h2>{{ media.contactTitle }}</h2>
      <p>{{ media.contact }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a></p>
    </section>
  </article>
</template>

<style scoped>
.about-intro {
  padding-block: clamp(3rem, 5vw, 5rem);
}

.subtitle {
  margin-top: .75rem;
  font: italic 500 clamp(1.7rem, 2.6vw, 2.3rem) / 1.15 var(--display);
  color: var(--pine);
  letter-spacing: -.02em;
}

.media-row {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 2rem clamp(3rem, 6vw, 6rem);
  align-items: start;
  padding-block: clamp(2.75rem, 5vw, 4.5rem);
  font-size: clamp(1rem, 1.25vw, 1.125rem);
  text-wrap: pretty;
  overflow-wrap: anywhere;
}

.media-row + .media-row {
  border-top: 1px solid var(--line);
}

h2 {
  font-size: clamp(2.125rem, 3.2vw, 2.75rem);
}

h2 span {
  display: block;
  margin-top: .5rem;
  color: var(--muted);
  font: italic 500 1.5rem / 1.2 var(--display);
  letter-spacing: -.01em;
}

button, p + p, ol + p {
  margin-top: 1.4rem;
}

@media (width > 53rem) {
  .quote {
    grid-area: 1 / 2 / 3 / 3;
  }
}

.founder-profile {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.founder-profile img {
  flex: none;
  width: clamp(5rem, 7vw, 6.5rem);
  padding: .2rem;
}

.founder-profile figcaption {
  margin: 0;
  line-height: 1.4;
  text-wrap: balance;
}

.founder-profile strong {
  display: block;
  margin-bottom: .25rem;
  color: var(--pine);
  font: 600 1.5rem / 1.1 var(--display);
}

ul, ol {
  margin: 0;
  padding-left: 1.4rem;
}

li {
  padding-left: .35rem;
}

li + li, .fine {
  margin-top: .85rem;
}

li::marker {
  font-weight: 750;
  color: var(--ochre);
}

.materials {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2.25rem 1.5rem;
  margin-top: .75rem;
  text-align: center;
}

.materials figure {
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.preview {
  display: grid;
  place-items: center;
  aspect-ratio: 3 / 2;
  background: white;
  border: 1px solid var(--line);
}

.preview img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: contain;
}

.preview img[src$="green.svg"] {
  width: 60%;
}

.materials figcaption {
  margin-block: 1rem;
  font-size: 1rem;
  font-weight: 650;
  color: var(--pine);
}

.formats {
  display: flex;
  justify-content: center;
  gap: .6rem;
}

.formats a {
  min-height: 2.75rem;
  padding-inline: 1rem;
}

@media (width <= 62rem) {
  .materials {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 53rem) {
  .media-row {
    grid-template-columns: 1fr;
    gap: 1.5rem;
  }

  .about-intro picture {
    width: min(85%, 24rem);
  }
}

@media (width <= 34rem) {
  .materials {
    grid-template-columns: 1fr;
  }

  .preview {
    width: min(100%, 22rem);
    justify-self: center;
  }
}
</style>
