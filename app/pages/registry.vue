<script setup lang="ts">
import { categories, entryCount, examples, formattedDate, pageSize } from '#shared/registry'
import type { Category } from '#shared/registry'

definePageMeta({ path: '/rejestr' })
const { pl } = useAppConfig()
const listing = pl.listing
const route = useRoute()

const query = computed<{ q: string, kategoria: Category | '', strona: number }>(() => {
  const { q, kategoria, strona } = route.query
  const page = Number(strona)
  return {
    q: typeof q === 'string' ? q.trim().slice(0, 180) : '',
    kategoria: categories.find(item => item === kategoria) || '',
    strona: Number.isInteger(page) && page >= 1 && page <= 1000000 ? page : 1,
  }
})
const search = ref(query.value.q)
watch(query, value => { search.value = value.q })

function registryLink(category: Category | '', page = 1, term = query.value.q) {
  return {
    path: '/rejestr',
    query: { q: term || undefined, kategoria: category || undefined, strona: page > 1 ? page : undefined },
  }
}

function submitSearch() {
  return navigateTo(registryLink(query.value.kategoria, 1, search.value.trim()))
}

const { data, status, refresh } = await useFetch('/api/registry', { query })
const filtered = computed(() => Boolean(query.value.q || query.value.kategoria))
const selectedCategory = computed({
  get: () => query.value.kategoria,
  set: (category: Category | '') => { void navigateTo(registryLink(category)) },
})
const visibleExamples = computed(() => selectedCategory.value
  ? examples.filter(example => example.category === selectedCategory.value)
  : examples)
const lastPage = computed(() => Math.ceil((data.value?.total ?? 0) / pageSize))
const missingPage = computed(() => query.value.strona > 1 && data.value && query.value.strona > lastPage.value)
const request = useRequestEvent()
if (request && status.value === 'error') setResponseStatus(request, 503)
else if (request && missingPage.value) setResponseStatus(request, 404)

usePublicPage(() => {
  const page = query.value.strona
  const suffix = page > 1 ? ' · ' + listing.page + ' ' + page : ''
  return {
    path: '/rejestr' + (page > 1 ? '?strona=' + page : ''),
    title: pl.seo.registry + suffix,
    description: pl.seo.registryDescription + suffix,
    type: 'CollectionPage',
    entries: data.value?.items,
    noindex: filtered.value || Boolean(missingPage.value) || status.value !== 'success',
  }
})
</script>

<template>
  <section class="wrap section registry">
    <p class="eyebrow">{{ pl.publicRegistry }}</p>
    <h1>{{ listing.title }}</h1>
    <p class="lead">{{ listing.lead }}</p>

    <form class="search" role="search" @submit.prevent="submitSearch">
      <div>
        <UIcon name="i-lucide-search" />
        <input v-model="search" type="search" name="q" :placeholder="listing.placeholder" :aria-label="listing.placeholder" maxlength="180">
      </div>
      <button class="button" type="submit">{{ listing.search }}</button>
    </form>
    <nav class="filters" :aria-label="pl.form.category">
      <NuxtLink :to="registryLink('')" :aria-current="!query.kategoria ? 'true' : undefined" :class="{ selected: !query.kategoria }">{{ listing.all }}</NuxtLink>
      <NuxtLink
        v-for="category in categories" :key="category" :to="registryLink(category)"
        :class="{ selected: query.kategoria === category }"
        :aria-current="query.kategoria === category ? 'true' : undefined"
      >{{ pl.fields[category] }}</NuxtLink>
    </nav>
    <div class="field mobile-filter">
      <label for="registry-category">{{ pl.form.category }}</label>
      <div class="select-wrap">
        <select id="registry-category" v-model="selectedCategory" name="kategoria">
          <option value="">{{ listing.allCategories }}</option>
          <option v-for="category in categories" :key="category" :value="category">{{ pl.fields[category] }}</option>
        </select>
        <UIcon name="i-lucide-chevron-down" />
      </div>
    </div>

    <div aria-live="polite">
      <p v-if="status === 'success' && data" class="result-count">{{ entryCount(data.total) }}</p>
      <div v-if="status === 'pending'" class="empty">{{ listing.loading }}</div>
      <div v-else-if="status === 'error'" class="empty">
        <p>{{ listing.failed }}</p>
        <button type="button" class="button compact" @click="refresh()">{{ listing.retry }}</button>
      </div>
      <template v-else-if="data?.items.length">
        <ul class="entries">
          <li v-for="entry in data.items" :key="entry.code">
            <NuxtLink :to="'/d/' + entry.code">
              <span>
                <span class="entry-category">{{ pl.fields[entry.category] }}</span>
                <strong>{{ entry.title }}</strong>
                <span>{{ entry.author }}</span>
              </span>
              <span>{{ pl.methods[entry.method].title }}</span>
              <span class="entry-meta">
                <span>{{ entry.code }}</span>
                <time :datetime="entry.published_at">{{ formattedDate(entry.published_at) }}</time>
              </span>
            </NuxtLink>
          </li>
        </ul>
        <nav v-if="lastPage > 1" class="pages" :aria-label="listing.pages">
          <NuxtLink v-if="query.strona > 1" :to="registryLink(query.kategoria, query.strona - 1)">{{ listing.previous }}</NuxtLink>
          <span>{{ listing.page }} {{ query.strona }} {{ listing.of }} {{ lastPage }}</span>
          <NuxtLink v-if="query.strona < lastPage" :to="registryLink(query.kategoria, query.strona + 1)">{{ listing.next }}</NuxtLink>
        </nav>
      </template>
      <div v-else class="empty">
        <UIcon name="i-lucide-book-open" class="step-icon" />
        <template v-if="query.strona > 1">
          <h2>{{ listing.noMatch }}</h2>
          <NuxtLink class="button compact" :to="registryLink(query.kategoria)">{{ listing.resetPage }}</NuxtLink>
        </template>
        <template v-else-if="filtered">
          <h2>{{ listing.noMatch }}</h2>
          <p>{{ listing.suggestion }}</p>
          <NuxtLink class="button compact" to="/rejestr">{{ listing.clear }}</NuxtLink>
        </template>
        <template v-else>
          <h2>{{ listing.empty }}</h2>
          <p>{{ listing.invite }}</p>
          <NuxtLink class="button compact" to="/deklaracja">{{ pl.declare }}</NuxtLink>
        </template>
      </div>
    </div>
    <RegistryExamples
      v-if="!query.q && query.strona === 1 && status === 'success'"
      :key="selectedCategory" :items="visibleExamples"
    />
  </section>
</template>
