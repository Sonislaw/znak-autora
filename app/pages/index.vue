<script setup lang="ts">
import { methods } from '#shared/registry'

const { pl } = useAppConfig()
const home = pl.landing
const icons = ['i-lucide-pen-line', 'i-lucide-book-open', 'i-lucide-qr-code']
useServerHead({
  link: ['manrope', 'cormorant-garamond', 'cormorant-garamond-italic'].map(name => ({
    rel: 'preload', as: 'font', href: '/fonts/' + name + '-pl.woff2',
    type: 'font/woff2', crossorigin: 'anonymous' as const,
  })),
})
usePublicPage({ path: '/', title: pl.seo.home, description: pl.description })
</script>

<template>
  <div>
    <section class="wrap hero">
      <div class="hero-copy">
        <p class="eyebrow">{{ home.intro }}</p>
        <h1>{{ home.headline }} <em>{{ home.emphasis }}</em></h1>
        <p class="lead">{{ home.lead }}</p>
        <div class="actions">
          <NuxtLink class="button" to="/deklaracja">{{ pl.declare }}</NuxtLink>
          <NuxtLink class="button secondary" to="/rejestr">{{ pl.browse }}</NuxtLink>
        </div>
        <ul class="benefits">
          <li v-for="benefit in home.benefits" :key="benefit">{{ benefit }}</li>
        </ul>
      </div>
      <AuthorIllustration class="hero-art" />
    </section>
    <section class="panel section">
      <div class="wrap">
        <p class="eyebrow">{{ home.how }}</p>
        <h2>{{ home.stepsTitle }}</h2>
        <div class="columns">
          <article v-for="(step, index) in home.steps" :key="step.title">
            <UIcon class="step-icon" :name="icons[index]!" />
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
          </article>
        </div>
        <PhotoInvitation v-bind="home.photo" />
      </div>
    </section>
    <section class="wrap section reasons" aria-labelledby="reasons-heading">
      <h2 id="reasons-heading">{{ home.why }}</h2>
      <div class="columns">
        <article v-for="reason in home.reasons" :key="reason.title">
          <h3>{{ reason.title }}</h3>
          <p>{{ reason.text }}</p>
        </article>
      </div>
    </section>
    <section class="wrap section split">
      <div>
        <p class="eyebrow">{{ home.process }}</p>
        <h2>{{ home.processTitle }}</h2>
        <p class="lead">{{ home.processText }}</p>
        <figure class="sample">
          <img src="/images/author-mark-qr.svg" width="240" height="290" loading="lazy" :alt="pl.seo.sampleAlt">
          <figcaption>{{ pl.sample }}</figcaption>
        </figure>
      </div>
      <div class="method-list">
        <article v-for="method in methods" :key="method">
          <h3>{{ pl.methods[method].title }}</h3>
          <p>{{ pl.methods[method].text }}</p>
        </article>
      </div>
    </section>
    <section class="panel section centered">
      <div class="wrap narrow">
        <p class="eyebrow">{{ home.audience }}</p>
        <h2>{{ home.audienceTitle }}</h2>
        <p class="lead">{{ home.audienceText }}</p>
        <NuxtLink class="button" to="/deklaracja">{{ pl.declare }}</NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.reasons {
  border-bottom: 1px solid var(--line);
}
</style>
