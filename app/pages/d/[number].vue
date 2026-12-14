<script setup lang="ts">
import { setResponseStatus } from 'h3'
import { formatDate, statuses } from '#shared/deklaracje'
import type { Declaration, DeclarationEvent } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

definePageMeta({ key: route => route.path })
const route = useRoute()
const router = useRouter()
const fromRegistry = ref(false)
onMounted(() => {
  const state = router.options.history.state
  fromRegistry.value = state.znakAutoraRegistryResult === true && typeof state.back === 'string'
})
const backLabel = computed(() => fromRegistry.value ? copy.entry.backToResults : copy.entry.back)
const number = String(route.params.number)
const { data, error, refresh, status } = await useFetch<{
  entry: Declaration
  events: DeclarationEvent[]
  reportEnabled: boolean
}>(`/api/deklaracje/${encodeURIComponent(number)}`)

const missing = computed(() => error.value?.statusCode === 404)
const entry = computed(() => data.value?.entry)
const statusHelp = {
  active: copy.entry.activeHelp,
  suspended: copy.entry.suspendedHelp,
  withdrawn: copy.entry.withdrawnHelp,
  superseded: 'Ten wpis został zastąpiony. Pierwotny numer nadal prowadzi do historii deklaracji.',
}
const statusLabel = computed(() => entry.value ? statuses[entry.value.status] ?? 'Brak informacji o statusie' : '')
const statusDescription = computed(() => entry.value ? statusHelp[entry.value.status] ?? copy.entry.unavailable : '')
const entryTitle = computed(() => {
  const record = entry.value
  if (!record) return copy.extra.registryTitle
  const title = record.demo ? copy.extra.demoEntryTitle : copy.extra.entryTitle
  return title.replace(/\{(title|id)\}/g, (_, field) => field === 'title' ? record.title : record.number)
})
useSeoMeta({
  title: () => entryTitle.value,
  ogTitle: () => entry.value ? `${entry.value.title} · Znak Autora` : copy.registry.title,
  description: () => entry.value?.demo ? copy.entry.demo : copy.entry.trust,
  ogDescription: () => entry.value ? `${entry.value.signature} · ${entry.value.version}` : copy.registry.intro,
})
if (import.meta.server) {
  useResponseHeader('Cache-Control').value = 'no-store'
  const event = useRequestEvent()
  if (event && error.value) setResponseStatus(event, missing.value ? 404 : 503)
}
</script>

<template>
  <section v-if="status === 'pending' || error" class="wrap page-section max-w-[58rem]">
    <div class="paper flow">
      <h1 class="section-title">{{ copy.registry.title }}</h1>
      <p v-if="status === 'pending'" class="muted" role="status">{{ copy.registry.loading }}</p>
      <p v-else role="alert">{{ missing ? copy.entry.missing : copy.entry.unavailable }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton v-if="error && !missing" variant="outline" @click="refresh()">{{ copy.availability.retry }}</UButton>
        <UButton :to="fromRegistry ? undefined : '/rejestr'" variant="outline" @click="fromRegistry && router.back()">{{ backLabel }}</UButton>
      </div>
    </div>
  </section>
  <section v-else-if="entry" class="wrap page-section max-w-[58rem]">
    <NuxtLink v-slot="{ href, navigate }" to="/rejestr" custom>
      <a :href="href ?? undefined" class="text-link inline-flex items-center gap-2 text-sm" @click.left.exact.prevent="fromRegistry ? router.back() : navigate()">
        <UIcon name="i-lucide-arrow-left" /> {{ backLabel }}
      </a>
    </NuxtLink>
    <article class="paper mt-5">
      <div v-if="entry.status !== 'active'" class="status-panel mb-5" :data-status="entry.status">
        <p class="font-bold">{{ copy.entry.status }} · {{ statusLabel }}</p>
        <p class="mt-1 text-sm">{{ statusDescription }}</p>
      </div>
      <p v-if="entry.demo" class="muted mb-4 text-sm">
        <strong class="mr-2 text-primary">Przykład</strong> {{ copy.entry.demo }}
      </p>
      <h1 class="page-title [overflow-wrap:anywhere]">{{ entry.title }}</h1>
      <p class="mt-6 break-words font-display text-2xl font-bold" :style="{ color: entry.tasks.length ? 'var(--ochre)' : 'var(--green)' }">{{ entry.signature }}</p>
      <MetrykaZnaku :entry="entry" class="mt-5" />
      <p v-if="entry.scope" class="muted mt-3 text-sm">{{ copy.entry.scopeHelp }}</p>
      <dl class="mt-5 grid gap-4 border-y border-default py-5 text-sm sm:grid-cols-2">
        <div>
          <dt class="font-bold">{{ copy.entry.id }}</dt>
          <dd class="muted mt-1 font-mono">{{ entry.number }}</dd>
        </div>
        <div v-if="entry.status === 'active'">
          <dt class="font-bold">{{ copy.entry.status }}</dt>
          <dd class="mt-1">
            <span class="status-text">{{ statusLabel }}</span>
            <p class="muted mt-2 text-sm">{{ statusDescription }}</p>
          </dd>
        </div>
        <div>
          <dt class="font-bold">{{ copy.entry.published }}</dt>
          <dd class="muted mt-1">{{ formatDate(entry.issuedAt) }}</dd>
        </div>
        <div>
          <dt class="font-bold">{{ copy.entry.rules }}</dt>
          <dd class="mt-1"><NuxtLink class="text-link" to="/zasady">{{ entry.rulesVersion }}</NuxtLink></dd>
        </div>
      </dl>
      <h2 class="mt-6 font-display text-xl font-bold">{{ entry.demo ? copy.statement.exampleHeading : copy.statement.heading }}</h2>
      <p class="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">{{ entry.statement }}</p>
      <p class="muted mt-3 text-sm">{{ copy.entry.trust }}</p>
      <UButton v-if="entry.replacement" class="mt-5" variant="outline" :to="`/d/${entry.replacement}`" trailing-icon="i-lucide-arrow-right">
        {{ copy.entry.replaced }}
      </UButton>
    </article>
    <details v-if="data?.events.length" :open="entry.status !== 'active'" class="paper mt-4">
      <summary class="cursor-pointer font-bold">Historia statusu</summary>
      <ol class="mt-4 divide-y divide-default">
        <li v-for="(change, index) in data.events" :key="index" class="py-3">
          <strong>{{ statuses[change.status] }}</strong> · <time :datetime="change.createdAt">{{ formatDate(change.createdAt) }}</time>
          <p class="muted mt-1 break-words text-sm">{{ change.reason }}</p>
        </li>
      </ol>
    </details>
    <ZglosRozbieznosc v-if="data?.reportEnabled && !entry.demo" :number="entry.number" class="mt-4" />
  </section>
</template>

<style scoped>
.status-text { display: inline-block; padding: .25rem .55rem; font-size: .85rem; border-radius: .4rem; background: var(--green-wash); color: var(--green); font-weight: 700; }
.status-panel { padding: .85rem 1rem; border-radius: .55rem; background: var(--red-wash); color: var(--red); }
.status-panel[data-status="suspended"] { background: var(--ochre-wash); color: var(--ochre); }
</style>
