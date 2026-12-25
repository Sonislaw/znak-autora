<script setup lang="ts">
import type { DeclarationInput } from '#shared/registry'

definePageMeta({ path: '/deklaracja' })
const { pl } = useAppConfig()
const { form, owner } = pl
useSeoMeta({ title: pl.declare, description: form.lead, ogTitle: pl.declare, ogDescription: form.lead })
const publishing = ref(false)
const errorMessage = ref('')
const sentTo = ref('')
const notice = ref<HTMLElement>()
let requestId = ''
let previousBody = ''

async function publish(fields: DeclarationInput & { email: string }) {
  if (publishing.value) return
  const body = JSON.stringify(fields)
  if (previousBody !== body) {
    requestId = crypto.randomUUID()
    previousBody = body
  }
  publishing.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/registry', { method: 'POST', body: { ...fields, requestId }, retry: 0, timeout: 30000 })
    sentTo.value = fields.email
    await nextTick()
    notice.value?.focus()
    window.scrollTo(0, 0)
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 422) errorMessage.value = form.invalid
    else if (status === 429) errorMessage.value = form.slowDown
    else if (status === 409) errorMessage.value = form.conflict
    else errorMessage.value = form.failed
  } finally {
    publishing.value = false
  }
}
</script>

<template>
  <div class="wrap section">
    <section v-if="sentTo" ref="notice" class="private-panel" tabindex="-1" role="status">
      <UIcon name="i-lucide-mail-check" />
      <h1>{{ owner.waiting }}</h1>
      <p class="lead">{{ owner.sent }} <strong>{{ sentTo }}</strong>.</p>
      <p>{{ owner.pending }}</p>
      <p>{{ owner.keep }}</p>
      <button class="button secondary compact" type="button" @click="sentTo = ''">{{ owner.correct }}</button>
    </section>
    <div v-show="!sentTo">
      <div class="page-intro">
        <p class="eyebrow">{{ form.eyebrow }}</p>
        <h1>{{ pl.declare }}</h1>
        <p class="lead">{{ form.lead }}</p>
      </div>
      <div class="with-aside">
        <DeclarationForm :publishing="publishing" :error="errorMessage" @submit="publish" />
        <aside class="badge-panel sample-panel">
          <h2>{{ form.preview }}</h2>
          <figure>
            <img src="/images/author-mark-qr.svg" :alt="pl.sample" width="190" height="204">
            <figcaption>{{ pl.sample }}</figcaption>
          </figure>
          <p>{{ form.previewText }}</p>
        </aside>
      </div>
    </div>
  </div>
</template>
