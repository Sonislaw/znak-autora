<script setup lang="ts">
import navigation from '~/assets/navigation.js?raw'

const { pl } = useAppConfig()
const route = useRoute()
const year = new Date().getFullYear()

// Run once per document, including the server-only landing page.
useServerHead({ script: [{ innerHTML: navigation, tagPosition: 'bodyClose' }] })
useHead({
  titleTemplate: title => title ? title + ' | ' + pl.name : pl.name,
})
useSeoMeta({
  ogSiteName: pl.name,
  ogLocale: 'pl_PL',
  ogType: 'website',
})
</script>

<template>
  <a class="skip" href="#content">{{ pl.skip }}</a>
  <header class="masthead">
    <div class="wrap header-inner">
      <NuxtLink class="brand" to="/">
        <img src="/images/author-mark-green.svg" width="50" height="26" alt="">
        {{ pl.name }}
      </NuxtLink>
      <button
        type="button" class="menu-button"
        aria-controls="navigation" aria-expanded="false" :aria-label="pl.menu" :data-close="pl.close"
      >
        <UIcon class="menu-icon" name="i-lucide-menu" aria-hidden="true" />
        <UIcon class="close-icon" name="i-lucide-x" aria-hidden="true" />
      </button>
      <nav id="navigation" :aria-label="pl.navigation">
        <NuxtLink to="/rejestr">{{ pl.registry }}</NuxtLink>
        <div class="project-group">
          <button
            type="button" class="project-toggle"
            aria-controls="project-links" aria-expanded="false"
          >
            {{ pl.about }} <UIcon name="i-lucide-chevron-down" aria-hidden="true" />
          </button>
          <ul id="project-links" class="project-links">
            <li><NuxtLink to="/o-projekcie">{{ pl.meetUs }}</NuxtLink></li>
            <li><NuxtLink to="/partnerzy">{{ pl.partners.title }}</NuxtLink></li>
            <li><NuxtLink to="/dla-mediow">{{ pl.media.title }}</NuxtLink></li>
          </ul>
        </div>
        <NuxtLink class="button compact" to="/deklaracja">{{ pl.declare }}</NuxtLink>
      </nav>
    </div>
  </header>
  <main id="content" tabindex="-1">
    <NuxtPage />
  </main>
  <footer>
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <div class="footer-identity">
            <NuxtLink class="footer-qr" to="/d/ZA-7B2D65193456" no-prefetch>
              <img src="/images/author-mark-qr.svg" width="888" height="1074" loading="lazy" :alt="pl.projectQr">
            </NuxtLink>
            <div>
              <NuxtLink class="brand" to="/">
                <img src="/images/author-mark-white.svg" width="50" height="26" alt="">
                {{ pl.name }}
              </NuxtLink>
              <p class="footer-motto">{{ pl.title }}</p>
            </div>
          </div>
          <SupportLink class="footer-support" :label="pl.support.footer" />
        </div>
        <div class="footer-links">
          <h2>{{ pl.project }}</h2>
          <NuxtLink to="/o-projekcie">{{ pl.about }}</NuxtLink>
          <NuxtLink to="/rejestr">{{ pl.publicRegistry }}</NuxtLink>
          <NuxtLink to="/dla-mediow">{{ pl.media.title }}</NuxtLink>
          <NuxtLink to="/materialy">{{ pl.materials.title }}</NuxtLink>
          <NuxtLink to="/partnerzy">{{ pl.partners.title }}</NuxtLink>
          <NuxtLink to="/regulamin">{{ pl.legal.termsTitle }}</NuxtLink>
          <NuxtLink to="/polityka-prywatnosci">{{ pl.legal.privacyTitle }}</NuxtLink>
        </div>
        <div class="footer-links">
          <h2>{{ pl.forAuthors }}</h2>
          <NuxtLink to="/deklaracja">{{ pl.declare }}</NuxtLink>
          <NuxtLink :to="{ path: '/narzedzie', query: { kod: route.params.code } }">{{ pl.photo.title }}</NuxtLink>
          <NuxtLink to="/o-projekcie#pytania">{{ pl.faq }}</NuxtLink>
          <NuxtLink :to="{ path: '/zglos-naruszenie', query: { kod: route.params.code } }">{{ pl.legal.report }}</NuxtLink>
          <a :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>
        </div>
      </div>
      <div class="copyright">© {{ year }} {{ pl.name }} · znakautora.pl</div>
    </div>
  </footer>
</template>
