<script setup lang="ts">
import { formattedDate } from '#shared/registry'
import type { Declaration } from '#shared/registry'

definePageMeta({ key: route => route.path })
const { pl } = useAppConfig()
const code = String(useRoute().params.code).toUpperCase()
const { siteUrl } = useRuntimeConfig().public
const url = new URL('/d/' + code, siteUrl).href
const { data: entry, error, refresh } = await useFetch<Declaration>('/api/registry/' + encodeURIComponent(code))
const published = useState<string>('published-code', () => '')
const showSuccess = published.value === code
const updated = useState<string>('updated-code', () => '')
const showUpdated = updated.value === code
const copied = ref(false)
const manualCopy = ref(false)
const missing = computed(() => error.value?.statusCode === 404)
const request = useRequestEvent()
if (request && error.value) setResponseStatus(request, missing.value ? 404 : 503)
onMounted(() => {
  published.value = ''
  updated.value = ''
})
useSeoMeta({
  title: () => entry.value ? entry.value.title + ' · ' + entry.value.author : pl.entry.heading,
  ogTitle: () => entry.value?.title,
  ogUrl: url,
  description: () => entry.value ? pl.methods[entry.value.method].title : pl.description,
})
useHead({ link: [{ rel: 'canonical', href: url }] })

async function copyLink() {
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2500)
  } catch {
    manualCopy.value = true
  }
}
</script>

<template>
  <div class="wrap section">
    <NuxtLink class="text-link" to="/rejestr">{{ pl.entry.back }}</NuxtLink>
    <div v-if="entry" class="with-aside detail">
      <article>
        <p v-if="showSuccess" class="success" role="status">{{ pl.form.saved }}</p>
        <p v-if="showUpdated" class="success" role="status">{{ pl.owner.updated }}</p>
        <p class="eyebrow">{{ pl.entry.heading }}</p>
        <h1>{{ entry.title }}</h1>
        <p class="byline">{{ entry.author }}</p>
        <dl>
          <div><dt>{{ pl.form.category }}</dt><dd>{{ pl.fields[entry.category] }}</dd></div>
          <div><dt>{{ pl.entry.date }}</dt><dd>{{ formattedDate(entry.published_at) }}</dd></div>
          <div><dt>{{ pl.entry.code }}</dt><dd>{{ entry.code }}</dd></div>
        </dl>
        <p v-if="entry.description" class="description">{{ entry.description }}</p>
        <a v-if="entry.link" :href="entry.link" class="text-link" rel="noopener noreferrer nofollow ugc" target="_blank">
          {{ pl.entry.viewWork }} <UIcon name="i-lucide-external-link" />
        </a>
        <section>
          <h2>{{ pl.methods[entry.method].title }}</h2>
          <p>{{ pl.methods[entry.method].text }}</p>
        </section>
        <p class="fine">{{ pl.entry.statement }}</p>
        <button type="button" class="button secondary compact" @click="copyLink">
          <UIcon name="i-lucide-link" />
          <span aria-live="polite">{{ copied ? pl.entry.copied : pl.entry.copy }}</span>
        </button>
        <input v-if="manualCopy" readonly :value="url" :aria-label="pl.entry.copy" @focus="($event.target as HTMLInputElement).select()">
        <p class="report-link fine">
          <NuxtLink class="text-link" :to="{ path: '/zglos-naruszenie', query: { kod: entry.code } }">{{ pl.legal.report }}</NuxtLink>
        </p>
      </article>
      <MarkDownloads :code="entry.code" />
    </div>
    <div v-else class="empty">
      <h1>{{ missing ? pl.entry.missing : pl.entry.unavailable }}</h1>
      <button v-if="!missing" class="button" type="button" @click="refresh()">{{ pl.listing.retry }}</button>
    </div>
  </div>
</template>
