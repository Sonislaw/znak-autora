<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import { newWorkKinds } from '#shared/profiles'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

useSeoMeta({ title: copy.extra.registryTitle, ogTitle: `${copy.registry.title} · Znak Autora`, description: copy.registry.intro })
const { availability } = useDostepnosc()
const router = useRouter()
const emptyFilters = (q = '') => ({ q, kind: '', ai: '', page: 1 })
const filters = useState('rejestr-filtry', emptyFilters)
const visitedResult = useState('rejestr-odwiedzony-wpis', () => '')
const query = ref({ ...filters.value })
const searching = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined

const mounted = ref(false)
onMounted(() => {
  mounted.value = true
  if (router.options.history.state.forward === `/d/${visitedResult.value}`) {
    document.getElementById(`wynik-${visitedResult.value}`)?.focus({ preventScroll: true })
  }
})
onBeforeUnmount(() => clearTimeout(searchTimer))

const filtered = computed(() => Boolean(query.value.q.trim() || query.value.kind || query.value.ai))

function applyFilters() {
  clearTimeout(searchTimer)
  query.value = { ...filters.value }
  searching.value = false
}

function searchFor(value: string | number) {
  filters.value.q = String(value)
  filters.value.page = 1
  searching.value = true
  clearTimeout(searchTimer)
  searchTimer = setTimeout(applyFilters, 180)
}

function changeFilter(filter: 'kind' | 'ai', event: Event) {
  filters.value[filter] = (event.target as HTMLSelectElement).value
  filters.value.page = 1
  applyFilters()
}

function changePage(page: number) {
  filters.value.page = page
  applyFilters()
}

function resetFilters(q = '') {
  filters.value = emptyFilters(q)
  visitedResult.value = ''
  applyFilters()
}

const { data, status, error, refresh } = await useFetch<{
  entries: Declaration[]
  total: number
  pageSize: number
  demo: boolean
}>('/api/rejestr', { query, dedupe: 'cancel' })
const noMatchWithFilters = computed(() => data.value?.total === 0
  && Boolean(query.value.q.trim() && (query.value.kind || query.value.ai)))
</script>

<template>
  <section class="wrap page-section">
    <p class="label mb-3">Rejestr deklaracji</p>
    <h1 class="page-title">{{ copy.registry.title }}</h1>
    <p class="muted mt-4 max-w-[43rem]">{{ copy.registry.intro }}</p>
    <p v-if="data?.demo || (!data && availability.demo)" class="muted mt-2 text-sm">{{ copy.registry.demo }}</p>
    <div class="paper mt-7 grid gap-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:p-5">
      <UFormField :label="copy.registry.label" name="q">
        <UInput :model-value="filters.q" icon="i-lucide-search" type="search" maxlength="120" :placeholder="availability.demo ? copy.registry.placeholder : undefined"
          :disabled="!mounted" class="w-full" @update:model-value="searchFor" />
      </UFormField>
      <label class="field" for="filter-kind">
        {{ copy.registry.kind }}
        <select id="filter-kind" :value="filters.kind" class="native-select" :disabled="!mounted" @change="changeFilter('kind', $event)">
          <option value="">Wszystkie rodzaje</option>
          <option v-for="kind in newWorkKinds" :key="kind" :value="kind">{{ kind }}</option>
        </select>
      </label>
      <label class="field" for="filter-ai">
        {{ copy.registry.ai }}
        <select id="filter-ai" :value="filters.ai" class="native-select" :disabled="!mounted" @change="changeFilter('ai', $event)">
          <option value="">Wszystkie wpisy</option>
          <option value="none">Bez użycia AI</option>
          <option value="help">{{ copy.registry.technical }}</option>
        </select>
      </label>
    </div>
    <div class="mt-6 space-y-4">
      <p v-if="searching || status === 'pending'" class="muted text-sm" role="status">{{ copy.registry.loading }}</p>
      <div v-else-if="error" class="paper flow">
        <p role="alert">{{ copy.availability.registryOffline }}</p>
        <UButton variant="outline" :disabled="!mounted" @click="refresh()">{{ copy.availability.retry }}</UButton>
      </div>
      <template v-else-if="data">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="muted text-sm" role="status">{{ copy.registry.count.replace('{count}', String(data.total)) }}</p>
          <UButton v-if="filtered" variant="outline" @click="resetFilters()">{{ copy.registry.clear }}</UButton>
        </div>
        <ul v-if="data.entries.length" class="divide-y divide-default rounded-xl border border-default bg-default px-5">
          <li v-for="entry in data.entries" :key="entry.number" class="py-5">
            <PozycjaRejestru :entry="entry" registry-result @open="visitedResult = entry.number" />
          </li>
        </ul>
        <div v-else-if="filtered" class="paper flow">
          <h2 class="font-display text-xl font-bold">{{ noMatchWithFilters ? copy.registry.noMatchFiltered : copy.registry.noMatch }}</h2>
          <p class="muted">{{ noMatchWithFilters ? copy.registry.noMatchFilteredHelp : copy.registry.noMatchHelp }}</p>
          <UButton v-if="noMatchWithFilters" variant="outline" @click="resetFilters(filters.q)">{{ copy.registry.searchWithoutFilters }}</UButton>
        </div>
        <p v-else class="paper muted">{{ copy.registry.empty }}</p>
        <StronicowanieWpisow :model-value="filters.page" :total="data.total" :page-size="data.pageSize" @update:model-value="changePage" />
      </template>
    </div>
  </section>
</template>
