<script setup lang="ts">
import copy from '#shared/teksty-pl.json' with { type: 'json' }

const menuOpen = ref(false)
const route = useRoute()
const { availability, createLabel } = useDostepnosc()
watch(() => route.fullPath, () => { menuOpen.value = false })

const links = computed(() => [
  { to: '/zasady', label: 'Zasady' },
  { to: '/rejestr', label: 'Rejestr' },
  { to: '/#faq', label: 'Pytania' },
  ...(availability.value.demo ? [] : [{ to: '/moje-deklaracje', label: copy.account.title }]),
])
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <a href="#tresc" class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-default focus:p-3">Przejdź do treści</a>
    <header class="site-header" @keydown.esc="menuOpen = false">
      <div class="wrap flex h-[4.75rem] items-center justify-between gap-5">
        <NuxtLink to="/" class="brand">
          <span class="brand-sygnet" aria-hidden="true" />
          <span>Znak Autora</span>
        </NuxtLink>
        <nav class="hidden items-center gap-6 lg:flex" aria-label="Menu główne">
          <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link">{{ link.label }}</NuxtLink>
        </nav>
        <div class="flex shrink-0 items-center gap-2 sm:gap-3">
          <UColorModeButton class="hidden sm:inline-flex" aria-label="Zmień motyw" />
          <UButton to="/utworz" trailing-icon="i-lucide-arrow-up-right" class="hidden min-[400px]:inline-flex">{{ createLabel }}</UButton>
          <UButton
            type="button" color="neutral" variant="ghost"
            :icon="menuOpen ? 'i-lucide-x' : 'i-lucide-menu'" :aria-expanded="menuOpen"
            aria-controls="menu-mobilne" aria-label="Menu" class="lg:hidden"
            @click="menuOpen = !menuOpen"
          />
        </div>
      </div>
      <nav v-show="menuOpen" id="menu-mobilne" class="wrap flex flex-col gap-4 pb-5 lg:hidden" aria-label="Menu mobilne">
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link" @click="menuOpen = false">{{ link.label }}</NuxtLink>
        <NuxtLink to="/utworz" class="text-link" @click="menuOpen = false">{{ createLabel }}</NuxtLink>
      </nav>
    </header>
    <main id="tresc" class="flex-1" tabindex="-1">
      <slot />
    </main>
    <footer class="site-footer">
      <div class="wrap flex flex-wrap items-center justify-between gap-4 py-8">
        <NuxtLink to="/" class="brand text-base">
          <span class="brand-sygnet brand-sygnet-small" aria-hidden="true" /> Znak Autora
        </NuxtLink>
        <nav aria-label="Stopka" class="flex flex-wrap gap-5 text-sm">
          <NuxtLink class="nav-link" to="/zasady">Zasady 0.1</NuxtLink>
          <NuxtLink class="nav-link" to="/#faq">Pytania i odpowiedzi</NuxtLink>
        </nav>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.site-header { border-bottom: 1px solid var(--line); background: var(--paper); }
.site-footer { border-top: 1px solid var(--line); background: var(--surface); }
.brand { display: inline-flex; align-items: center; gap: .55rem; font-family: var(--font-display); font-weight: 700; font-size: 1.2rem; white-space: nowrap; }
.brand-sygnet { flex: none; width: 44px; aspect-ratio: 574 / 298; background: url('/znak-autora.svg?v=2') center / contain no-repeat; }
.brand-sygnet-small { width: 35px; }
.dark .brand-sygnet { background-image: url('/znak-autora-bialy.svg'); }
.nav-link { font-size: .91rem; font-weight: 700; color: var(--muted); }
.nav-link:hover, .nav-link.router-link-exact-active { color: var(--green); }
</style>
