<script setup lang="ts">
const { pl } = useAppConfig()
const route = useRoute()
const origin = new URL(useRuntimeConfig().public.siteUrl).origin
const pageUrl = computed(() => origin + route.path)
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement>()
const year = new Date().getFullYear()

watch(() => route.fullPath, () => { menuOpen.value = false })

function closeMenu() {
  if (menuOpen.value) {
    menuOpen.value = false
    menuButton.value?.focus()
  }
}

useHead({
  titleTemplate: title => title ? title + ' | ' + pl.name : pl.name,
  link: [{ rel: 'canonical', href: pageUrl }],
})
useSeoMeta({
  description: pl.description,
  ogUrl: pageUrl,
  ogSiteName: pl.name,
  ogLocale: 'pl_PL',
  ogType: 'website',
})
</script>

<template>
  <a class="skip" href="#content">{{ pl.skip }}</a>
  <header class="masthead" @keydown.esc="closeMenu">
    <div class="wrap header-inner">
      <NuxtLink class="brand" to="/" @click="menuOpen = false">
        <img src="/images/author-mark-green.svg" width="50" height="26" alt="">
        {{ pl.name }}
      </NuxtLink>
      <button
        ref="menuButton" type="button" class="menu-button"
        aria-controls="navigation" :aria-expanded="menuOpen" :aria-label="menuOpen ? pl.close : pl.menu"
        @click="menuOpen = !menuOpen"
      >
        <UIcon :name="menuOpen ? 'i-lucide-x' : 'i-lucide-menu'" />
      </button>
      <nav id="navigation" :aria-label="pl.navigation" :class="{ 'is-open': menuOpen }" @click="menuOpen = false">
        <NuxtLink to="/rejestr">{{ pl.registry }}</NuxtLink>
        <NuxtLink to="/o-projekcie">{{ pl.about }}</NuxtLink>
        <NuxtLink class="button compact" to="/deklaracja">{{ pl.declare }}</NuxtLink>
      </nav>
    </div>
  </header>
  <main id="content" tabindex="-1" @click="menuOpen = false">
    <NuxtPage />
  </main>
  <footer>
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <NuxtLink class="brand" to="/">
            <img src="/images/author-mark-white.svg" width="50" height="26" alt="">
            {{ pl.name }}
          </NuxtLink>
          <p class="footer-motto">{{ pl.title }}</p>
        </div>
        <div class="footer-links">
          <h2>{{ pl.project }}</h2>
          <NuxtLink to="/o-projekcie">{{ pl.about }}</NuxtLink>
          <NuxtLink to="/rejestr">{{ pl.publicRegistry }}</NuxtLink>
          <NuxtLink to="/dla-mediow">{{ pl.media.title }}</NuxtLink>
          <NuxtLink to="/regulamin">{{ pl.legal.termsTitle }}</NuxtLink>
          <NuxtLink to="/polityka-prywatnosci">{{ pl.legal.privacyTitle }}</NuxtLink>
        </div>
        <div class="footer-links">
          <h2>{{ pl.forAuthors }}</h2>
          <NuxtLink to="/deklaracja">{{ pl.declare }}</NuxtLink>
          <NuxtLink to="/o-projekcie#pytania">{{ pl.faq }}</NuxtLink>
          <NuxtLink :to="{ path: '/zglos-naruszenie', query: { kod: route.params.code } }">{{ pl.legal.report }}</NuxtLink>
          <a :href="'mailto:' + pl.legal.email">{{ pl.legal.email }}</a>
        </div>
      </div>
      <div class="copyright">© {{ year }} {{ pl.name }} · znakautora.pl</div>
    </div>
  </footer>
</template>
