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
function excerpt(text: string, limit: number) {
  const clean = text.replace(/\s+/gu, ' ').trim()
  const characters = Array.from(clean)
  if (characters.length <= limit) return clean
  return characters.slice(0, limit - 1).join('').replace(/\s+\S*$/u, '') + '…'
}

usePublicPage(() => {
  const record = entry.value
  if (!record) {
    return { path: '/rejestr', title: missing.value ? pl.entry.missing : pl.entry.unavailable, description: '', noindex: true }
  }
  const method = pl.methods[record.method]
  const description = [
    excerpt(record.author, 45) + ' · ' + pl.fields[record.category] + '.',
    method.title + '.',
    record.description || method.text,
  ].join(' ')
  return {
    path: '/d/' + record.code,
    image: '/og/' + record.code + '/image.png',
    imageAlt: '„' + record.title + '” — ' + record.author + '. ' + pl.seo.markAlt + ' ' + record.code + '.',
    title: excerpt(record.title, 64) + ' · ' + excerpt(record.author, 36),
    description: excerpt(description, 165),
    declaration: record,
  }
})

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
        <div v-if="showSuccess" class="success">
          <p role="status">{{ pl.form.saved }}</p>
          <PhotoInvitation :text="pl.entry.photoPrompt" :code="entry.code" />
        </div>
        <p v-if="showUpdated" class="success" role="status">{{ pl.owner.updated }}</p>
        <p class="eyebrow">{{ pl.entry.heading }}</p>
        <h1>{{ entry.title }}</h1>
        <p class="byline">{{ entry.author }}</p>
        <dl>
          <div><dt>{{ pl.form.category }}</dt><dd>{{ pl.fields[entry.category] }}</dd></div>
          <div><dt>{{ pl.entry.date }}</dt><dd>{{ formattedDate(entry.published_at) }}</dd></div>
          <div><dt>{{ pl.entry.code }}</dt><dd>{{ entry.code }}</dd></div>
        </dl>
        <WorkDescription v-if="entry.description" class="description" :text="entry.description" :doc="entry.descriptionDoc" />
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
    <section v-if="entry" class="creator-invitation" aria-labelledby="invitation-heading">
      <div>
        <h2 id="invitation-heading">{{ pl.entry.invitationTitle }}</h2>
        <p>{{ pl.entry.invitation }}</p>
      </div>
      <div class="invitation-links">
        <NuxtLink class="button" to="/deklaracja">{{ pl.declare }}</NuxtLink>
        <NuxtLink class="text-link" to="/o-projekcie">{{ pl.entry.learnMore }}</NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.creator-invitation {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  margin-top: clamp(3rem, 5vw, 4.5rem);
  border-top: 1px solid var(--line);
  padding-top: 2.5rem;
}

.creator-invitation h2 {
  font-size: clamp(2rem, 3vw, 2.375rem);
}

.creator-invitation p {
  margin-top: .75rem;
  max-width: 35rem;
  text-wrap: balance;
}

.invitation-links {
  display: flex;
  align-items: center;
  flex: none;
  gap: 1.5rem;
}

.invitation-links .text-link {
  font-size: .9375rem;
  padding-block: .625rem;
}

@media (width <= 58rem) {
  .creator-invitation {
    flex-direction: column;
    text-align: center;
    border: 0;
    padding-top: 0;
  }
}

@media (width <= 27rem) {
  .invitation-links {
    flex-direction: column;
    gap: .5rem;
  }
}
</style>
