<script setup lang="ts">
import type { Category, DeclarationInput, Method } from '#shared/registry'

definePageMeta({ path: '/deklaracja' })
const { pl } = useAppConfig()
const { form, owner } = pl
usePublicPage({ path: '/deklaracja', title: pl.seo.declare, description: form.lead })
const publishing = ref(false)
const errorMessage = ref('')
const sentTo = ref('')
const preview = shallowRef<DeclarationInput>()
const resending = ref(false)
const resent = ref(false)
const resendError = ref('')
const closed = ref(false)
const seconds = ref(0)
let countdown: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => clearInterval(countdown))

function pauseResend() {
  clearInterval(countdown)
  const until = Date.now() + 60000
  seconds.value = 60
  countdown = setInterval(() => {
    seconds.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    if (seconds.value === 0) clearInterval(countdown)
  }, 1000)
}

async function resend() {
  if (resending.value || seconds.value || closed.value || !sentTo.value || !requestId) return
  resending.value = true
  resent.value = false
  resendError.value = ''
  try {
    await $fetch('/api/registry/resend', { method: 'POST', body: { requestId }, retry: 0, timeout: 30000 })
    resent.value = true
    pauseResend()
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 410) {
      closed.value = true
      resendError.value = owner.resendUnavailable
    } else if (status === 429) {
      pauseResend()
      resendError.value = form.slowDown
    } else resendError.value = owner.resendFailed
  } finally {
    resending.value = false
  }
}
const notice = ref<HTMLElement>()
let requestId = ''
let previousBody = ''

async function publish(fields: DeclarationInput & { email: string }) {
  if (publishing.value) return
  const body = JSON.stringify(fields)
  if (previousBody !== body) {
    clearInterval(countdown)
    seconds.value = 0
    closed.value = false
    requestId = crypto.randomUUID()
    previousBody = body
  }
  publishing.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/registry', { method: 'POST', body: { ...fields, requestId }, retry: 0, timeout: 30000 })
    const { email, ...publicFields } = fields
    preview.value = publicFields
    resent.value = false
    resendError.value = ''
    sentTo.value = email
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
    <div v-if="sentTo && preview" class="waiting-layout">
      <section ref="notice" class="private-panel" tabindex="-1" role="status">
        <UIcon name="i-lucide-mail-check" />
        <h1>{{ owner.waiting }}</h1>
        <p class="lead">{{ owner.sent }} <strong>{{ sentTo }}</strong>.</p>
        <p>{{ owner.pending }}</p>
        <p>{{ owner.keep }}</p>
        <div class="actions">
          <button type="button" class="button compact" :disabled="resending || !!seconds || closed" @click="resend">
            {{ resending ? owner.resending : owner.resend }}
          </button>
          <button class="text-link" type="button" :disabled="resending" @click="sentTo = ''">{{ owner.correct }}</button>
        </div>
        <p v-if="resent" class="success">{{ owner.resent }}</p>
        <p v-if="resendError" class="error" role="alert">{{ resendError }}</p>
        <p v-if="seconds" class="fine" aria-live="off">{{ owner.resendWait }} {{ seconds }} s</p>
        <NuxtLink v-if="closed" class="text-link" to="/rejestr">{{ pl.browse }}</NuxtLink>
      </section>
      <aside class="entry-preview">
        <p class="eyebrow">{{ owner.preview }}</p>
        <p class="entry-category">{{ pl.fields[preview.category as Category] }}</p>
        <h2>{{ preview.title }}</h2>
        <p class="byline">{{ preview.author }}</p>
        <WorkDescription v-if="preview.description" class="preview-description" :text="preview.description" :doc="preview.descriptionDoc" />
        <p v-if="preview.link" class="fine">{{ preview.link }}</p>
        <h3>{{ pl.methods[preview.method as Method].title }}</h3>
        <p class="fine">{{ owner.previewNote }}</p>
      </aside>
    </div>
    <div v-show="!sentTo">
      <div class="page-intro">
        <p class="eyebrow">{{ form.eyebrow }}</p>
        <h1>{{ pl.declare }}</h1>
        <p class="lead">{{ form.lead }}</p>
      </div>
      <div class="with-aside">
        <DeclarationForm :submitted="!!sentTo" :publishing="publishing" :error="errorMessage" @submit="publish" />
        <aside class="badge-panel sample-panel">
          <h2>{{ form.preview }}</h2>
          <figure>
            <img src="/images/author-mark-qr.svg" :alt="pl.sample" width="240" height="290">
            <figcaption>{{ pl.sample }}</figcaption>
          </figure>
          <p>{{ form.previewText }}</p>
        </aside>
      </div>
    </div>
  </div>
</template>
