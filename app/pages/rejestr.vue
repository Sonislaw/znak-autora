<script setup lang="ts">
import type { Declaration } from '#shared/deklaracje'
import { workKinds } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

useSeoMeta({ title: copy.extra.registryTitle, ogTitle: `${copy.registry.title} · Znak Autora`, description: copy.registry.intro })
const { availability } = useDostepnosc()

const search = ref('')
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const query = reactive({ q: '', kind: '', ai: '', page: 1 })
const filtered = computed(() => Boolean(query.q.trim() || query.kind || query.ai))
function clearFilters() {
  search.value = ''
  Object.assign(query, { q: '', kind: '', ai: '', page: 1 })
}
watch(search, (value, _, onCleanup) => {
  const timer = setTimeout(() => {
    query.page = 1
    query.q = value
  }, 180)
  onCleanup(() => clearTimeout(timer))
})
watch(() => [query.kind, query.ai], () => { query.page = 1 })
const { data, status, error, refresh } = await useFetch<{
  entries: Declaration[]
  total: number
  pageSize: number
  demo: boolean
}>('/api/rejestr', { query })
</script>

<template>
  <section class="wrap page-section">
    <p class="label mb-3">Rejestr deklaracji</p>
    <h1 class="page-title">{{ copy.registry.title }}</h1>
    <p class="muted mt-4 max-w-[43rem]">{{ copy.registry.intro }}</p>
    <p v-if="data?.demo || (!data && availability.demo)" class="muted mt-2 text-sm">{{ copy.registry.demo }}</p>
    <div class="paper mt-7 grid gap-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:p-5">
      <UFormField :label="copy.registry.label" name="q">
        <UInput v-model="search" icon="i-lucide-search" type="search" maxlength="120" :placeholder="availability.demo ? copy.registry.placeholder : undefined" :disabled="!mounted" class="w-full" />
      </UFormField>
      <label class="field" for="filter-kind">
        {{ copy.registry.kind }}
        <select id="filter-kind" v-model="query.kind" class="native-select" :disabled="!mounted">
          <option value="">Wszystkie rodzaje</option>
          <option v-for="kind in workKinds" :key="kind">{{ kind }}</option>
        </select>
      </label>
      <label class="field" for="filter-ai">
        {{ copy.registry.ai }}
        <select id="filter-ai" v-model="query.ai" class="native-select" :disabled="!mounted">
          <option value="">Wszystkie wpisy</option>
          <option value="none">Bez użycia AI</option>
          <option value="help">{{ copy.registry.technical }}</option>
        </select>
      </label>
    </div>
    <div class="mt-6 space-y-4">
      <p v-if="status === 'pending'" class="muted text-sm" role="status">{{ copy.registry.loading }}</p>
      <div v-else-if="error" class="paper flow">
        <p role="alert">{{ copy.availability.registryOffline }}</p>
        <UButton variant="outline" :disabled="!mounted" @click="refresh()">{{ copy.availability.retry }}</UButton>
      </div>
      <template v-else-if="data">
        <p class="muted text-sm" role="status">{{ copy.registry.count.replace('{count}', String(data.total)) }}</p>
        <ul v-if="data.entries.length" class="divide-y divide-default rounded-xl border border-default bg-default px-5">
          <li v-for="entry in data.entries" :key="entry.number" class="py-5">
            <PozycjaRejestru :entry="entry" />
          </li>
        </ul>
        <div v-else-if="filtered" class="paper flow">
          <h2 class="font-display text-xl font-bold">{{ copy.registry.noMatch }}</h2>
          <p class="muted">{{ copy.registry.noMatchHelp }}</p>
          <UButton variant="outline" @click="clearFilters">{{ copy.registry.clear }}</UButton>
        </div>
        <p v-else class="paper muted">{{ copy.registry.empty }}</p>
        <StronicowanieWpisow v-model="query.page" :total="data.total" :page-size="data.pageSize" />
      </template>
    </div>
  </section>
</template>
