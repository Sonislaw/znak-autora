<script setup lang="ts">
const { pl } = useAppConfig()
const route = useRoute()
const menuOpen = ref(false)
const projectOpen = ref(false)
const masthead = useTemplateRef('masthead')
const projectGroup = useTemplateRef('projectGroup')
const projectButton = useTemplateRef('projectButton')
const menuButton = ref<HTMLButtonElement>()
const year = new Date().getFullYear()

function closeNavigation() {
  projectOpen.value = false
  menuOpen.value = false
}

function toggleMenu() {
  projectOpen.value = false
  menuOpen.value = !menuOpen.value
}

function escapeNavigation() {
  if (projectOpen.value) {
    projectOpen.value = false
    projectButton.value?.focus()
  } else if (menuOpen.value) {
    closeNavigation()
    menuButton.value?.focus()
  }
}

function dismissOutside(event: Event) {
  if (!(event.target instanceof Node)) return
  if (!masthead.value?.contains(event.target)) {
    closeNavigation()
  } else if (!menuOpen.value && !projectGroup.value?.contains(event.target)) {
    // The inline mobile submenu must not move the link under a finger before the click.
    projectOpen.value = false
  }
}

watch(() => route.fullPath, closeNavigation)
onMounted(() => {
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', dismissOutside)
  document.removeEventListener('focusin', dismissOutside)
})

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
  <header ref="masthead" class="masthead" @keydown.esc="escapeNavigation">
    <div class="wrap header-inner">
      <NuxtLink class="brand" to="/" @click="closeNavigation">
        <img src="/images/author-mark-green.svg" width="50" height="26" alt="">
        {{ pl.name }}
      </NuxtLink>
      <button
        ref="menuButton" type="button" class="menu-button"
        aria-controls="navigation" :aria-expanded="menuOpen" :aria-label="menuOpen ? pl.close : pl.menu"
        @click="toggleMenu"
      >
        <UIcon :name="menuOpen ? 'i-lucide-x' : 'i-lucide-menu'" />
      </button>
      <nav id="navigation" :aria-label="pl.navigation" :class="{ 'is-open': menuOpen }">
        <NuxtLink to="/rejestr" @click="closeNavigation">{{ pl.registry }}</NuxtLink>
        <div ref="projectGroup" class="project-group">
          <button
            ref="projectButton" type="button" class="project-toggle"
            aria-controls="project-links" :aria-expanded="projectOpen" @click="projectOpen = !projectOpen"
          >
            {{ pl.about }} <UIcon name="i-lucide-chevron-down" aria-hidden="true" />
          </button>
          <ul v-show="projectOpen" id="project-links" class="project-links">
            <li><NuxtLink to="/o-projekcie" @click="closeNavigation">{{ pl.meetUs }}</NuxtLink></li>
            <li><NuxtLink to="/partnerzy" @click="closeNavigation">{{ pl.partners.title }}</NuxtLink></li>
            <li><NuxtLink to="/dla-mediow" @click="closeNavigation">{{ pl.media.title }}</NuxtLink></li>
          </ul>
        </div>
        <NuxtLink class="button compact" to="/deklaracja" @click="closeNavigation">{{ pl.declare }}</NuxtLink>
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
