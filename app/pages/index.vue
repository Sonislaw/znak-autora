<script setup lang="ts">
import { demoDeclarations } from '#shared/przyklady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

const captions = new Map([
  ['ZA-2026-0001', copy.home.book],
  ['ZA-2026-0002', copy.home.photo],
  ['ZA-2026-0004', copy.home.illustration],
])
const examples = demoDeclarations.filter(entry => captions.has(entry.number))
const book = examples[0]!
const exampleIndex = ref(0)
const { availability, createLabel } = useDostepnosc()
const origin = useRequestURL().origin
const activeExample = computed(() => {
  const entry = examples[exampleIndex.value]!
  return { ...entry, url: availability.value.examples ? new URL(`/d/${entry.number}`, origin).href : undefined }
})
const notice = computed(() => availability.value.demo ? copy.availability.demoNotice
  : availability.value.publish ? copy.home.publicNote : copy.availability.issueOffline)
const headlineEnding = 'Twoja praca.'
const headlineMain = copy.home.title.slice(0, -headlineEnding.length).trim()
function showExample(offset: number) {
  exampleIndex.value = (exampleIndex.value + offset + examples.length) % examples.length
}

const description = computed(() => availability.value.demo ? copy.extra.homeDescription : copy.extra.liveDescription)
useSeoMeta({
  title: () => availability.value.demo ? copy.extra.homeTitle : copy.extra.liveTitle,
  description: () => description.value,
  ogTitle: `Znak Autora · ${copy.home.title}`,
  ogDescription: () => description.value,
})

const faq = computed(() => {
  const text = copy.faq
  const { demo, publish, registry } = availability.value
  const first: [string, string][] = demo ? [[text.demoQ, text.demoA]] : publish ? [[text.useQ, text.useA]] : []
  const questions: [string, string][] = [
    ...first,
    [text.proofQ, text.proofA],
    [text.scopeQ, text.scopeA],
    [text.technicalQ, text.technicalA],
    [text.ideasQ, text.ideasA],
    [text.teamQ, text.teamA],
    [text.olderQ, text.olderA],
  ]
  if (registry) questions.push([text.qrQ, demo ? text.qrDemoA : text.qrLiveA])
  if (demo || registry) questions.push([text.mistakeQ, demo ? text.mistakeDemoA : text.mistakeLiveA])
  return questions
})
</script>

<template>
  <section class="hero">
    <div class="wrap grid items-center gap-10 py-13 sm:py-18 lg:grid-cols-[1fr_1.04fr] lg:gap-14 lg:py-[5.7rem]">
      <div>
        <p class="label mb-5">{{ copy.home.eyebrow }}</p>
        <h1 class="hero-title">
          {{ headlineMain }} <em>{{ headlineEnding }}</em>
        </h1>
        <p class="muted mt-6 max-w-[33rem] text-lg leading-relaxed sm:text-xl">
          {{ copy.home.lead }}
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <UButton to="/utworz" size="xl" trailing-icon="i-lucide-arrow-right">{{ createLabel }}</UButton>
          <UButton to="/rejestr" size="xl" color="neutral" variant="outline">{{ copy.home.readerCta }}</UButton>
        </div>
        <p class="muted mt-5 flex items-center gap-2 text-sm">
          <UIcon v-if="availability.publish" name="i-lucide-check" class="size-4 shrink-0 text-primary" aria-hidden="true" />
          {{ notice }}
        </p>
      </div>
      <figure class="specimen" aria-label="Przykłady znaku">
        <div class="specimen-top">
          <p class="label">{{ copy.home.example }}</p>
          <span class="muted font-mono text-xs" aria-hidden="true">{{ exampleIndex + 1 }} / {{ examples.length }}</span>
        </div>
        <div class="specimen-frame">
          <PodgladZnaku :entry="activeExample" />
        </div>
        <figcaption class="specimen-caption">
          <div class="min-w-0">
            <p aria-live="polite">{{ captions.get(activeExample.number) }}</p>
            <NuxtLink v-if="availability.examples" :to="`/d/${activeExample.number}`" class="text-link mt-2 inline-block">{{ copy.home.exampleLink }}</NuxtLink>
          </div>
          <div class="flex shrink-0 gap-2">
            <UButton icon="i-lucide-arrow-left" aria-label="Poprzedni przykład" color="neutral" variant="outline" @click="showExample(-1)" />
            <UButton icon="i-lucide-arrow-right" aria-label="Następny przykład" color="neutral" variant="outline" @click="showExample(1)" />
          </div>
        </figcaption>
      </figure>
    </div>
  </section>

  <section class="rules-band" aria-labelledby="mozna-podpisac">
    <div class="wrap page-section">
      <h2 id="mozna-podpisac" class="section-title">{{ copy.home.examplesTitle }}</h2>
      <p class="muted mt-3 max-w-[43rem] leading-relaxed">{{ copy.home.examplesIntro }}</p>
      <div class="mt-7 grid gap-4 md:grid-cols-3">
        <article class="rule-card">
          <UIcon name="i-lucide-pen-line" class="rule-icon" aria-hidden="true" />
          <h3>{{ copy.home.manualTitle }}</h3>
          <p>{{ copy.home.manual }}</p>
        </article>
        <article class="rule-card is-technical">
          <UIcon name="i-lucide-sliders-horizontal" class="rule-icon" aria-hidden="true" />
          <h3>{{ copy.home.assistTitle }}</h3>
          <p>{{ copy.home.assist }}</p>
        </article>
        <article class="rule-card is-explanation">
          <h3>{{ copy.home.ineligibleTitle }}</h3>
          <p>{{ copy.home.ineligible }}</p>
        </article>
      </div>
      <UButton class="mt-6" to="/zasady" variant="outline" trailing-icon="i-lucide-arrow-right">{{ copy.home.guide }}</UButton>
    </div>
  </section>

  <section class="wrap page-section grid items-start gap-7 md:grid-cols-2" aria-labelledby="czesc-ksiazki">
    <div>
      <h2 id="czesc-ksiazki" class="section-title">{{ copy.home.scopeTitle }}</h2>
      <p class="muted mt-4 leading-relaxed">{{ copy.home.scopeBody }}</p>
      <p class="muted mt-4 text-sm">{{ copy.home.trust }}</p>
    </div>
    <figure class="paper text-sm">
      <figcaption class="label mb-3">{{ copy.extra.inBook }}</figcaption>
      <p><strong class="font-display text-lg">{{ book.title }}</strong> · {{ book.version }}</p>
      <p class="muted mt-2">{{ book.scope }} · {{ book.name }}</p>
      <p class="mt-3 font-bold text-primary">{{ book.signature }}</p>
      <p class="muted mt-1">{{ copy.statement.exclude }} · {{ book.exclude }}</p>
      <p class="muted mt-4 text-xs">Znak Autora ·
        <NuxtLink v-if="availability.examples" :to="`/d/${book.number}`" class="text-link">{{ book.number }}</NuxtLink>
        <span v-else>{{ book.number }}</span> · Przykład
      </p>
    </figure>
  </section>

  <section id="faq" class="wrap page-section grid gap-8 lg:grid-cols-[.65fr_1fr]" aria-labelledby="faq-title">
    <h2 id="faq-title" class="section-title">Pytania i odpowiedzi</h2>
    <div class="faq">
      <details v-for="[question, answer] in faq" :key="question">
        <summary>{{ question }}</summary>
        <p>{{ answer }}</p>
      </details>
    </div>
  </section>
</template>

<style scoped>
.hero { background: radial-gradient(ellipse at 82% 55%, color-mix(in srgb, var(--green-wash) 65%, transparent), transparent 67%), var(--page); }
.hero-title { font-family: var(--font-display); font-weight: 700; font-size: clamp(2.7rem, 5.2vw, 4.65rem); line-height: 1.09; letter-spacing: -.055em; }
.hero-title em { display: block; color: var(--green); font-weight: 400; }
.specimen { padding: clamp(.85rem, 2.4vw, 1.55rem); border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); }
.specimen-top, .specimen-caption { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
.specimen-caption { align-items: flex-start; margin-top: 1.1rem; font-size: .875rem; line-height: 1.5; }
.specimen-frame { position: relative; margin-top: 1.3rem; transform: rotate(-1.3deg); box-shadow: 0 12px 30px #182e2627; background: #fffef9; border-radius: .2rem; }
.specimen-frame::before { content: ""; z-index: 1; position: absolute; width: 23%; height: 1.25rem; top: -.5rem; left: 39%; background: #d3b17ab0; transform: rotate(4deg); pointer-events: none; }
.rules-band { border-block: 1px solid var(--line); background: var(--surface); }
.rule-card { border: 1px solid var(--line); border-radius: .75rem; background: var(--paper); padding: 1.4rem; }
.rule-card h3 { margin-top: .75rem; font-family: var(--font-display); font-weight: 700; font-size: 1.2rem; }
.rule-card p, .faq p { margin-top: .5rem; color: var(--muted); line-height: 1.55; }
.rule-icon { width: 2rem; height: 2rem; padding: .3rem; border-radius: .35rem; background: var(--green-wash); color: var(--green); }
.is-technical .rule-icon { background: var(--ochre-wash); color: var(--ochre); }
.is-explanation h3 { margin-top: 0; }
.faq details { border-bottom: 1px solid var(--line); padding-block: 1rem; }
.faq summary { cursor: pointer; font-weight: 700; }
</style>
