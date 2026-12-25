<script setup lang="ts">
definePageMeta({ path: '/potwierdz' })
const { pl } = useAppConfig()
const owner = pl.owner
const published = useState('published-code', () => '')
const failed = ref(false)
const unavailable = ref(false)
useSeoMeta({ title: owner.checking })

usePrivateLink(async (fragment) => {
  const match = /^activate\.([a-f0-9]{64})$/.exec(fragment)
  if (!match) {
    failed.value = true
    return
  }
  try {
    const { code } = await $fetch<{ code: string }>('/api/ownership', {
      method: 'POST', body: { action: 'confirm', purpose: 'activate', token: match[1] }, retry: 0,
    })
    published.value = code
    clearNuxtData()
    await navigateTo('/d/' + code, { replace: true })
  } catch (cause) {
    unavailable.value = (cause as { statusCode?: number }).statusCode !== 410
    failed.value = true
  }
})
</script>

<template>
  <section class="wrap section private-panel" aria-live="polite">
    <p class="eyebrow">{{ owner.private }}</p>
    <h1 v-if="!failed">{{ owner.checking }}</h1>
    <template v-else>
      <h1>{{ unavailable ? pl.error : owner.expired }}</h1>
      <p class="lead">{{ unavailable ? owner.temporaryError : owner.expiredHint }}</p>
      <NuxtLink class="button" to="/rejestr">{{ pl.browse }}</NuxtLink>
      <NuxtLink class="button secondary" to="/deklaracja">{{ pl.declare }}</NuxtLink>
    </template>
  </section>
</template>
