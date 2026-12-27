<script setup lang="ts">
definePageMeta({ path: '/zglos-naruszenie', key: route => route.fullPath })
const { pl } = useAppConfig()
const copy = pl.reportForm
const route = useRoute()
const initialCode = typeof route.query.kod === 'string' ? route.query.kod.trim().toUpperCase() : ''
const data = reactive({
  code: /^ZA-[A-F0-9]{12}$/.test(initialCode) ? initialCode : '',
  details: '', name: '', email: '', goodFaith: false, website: '',
})
const sending = ref(false)
const receipt = ref('')
const hasContact = ref(false)
const errorMessage = ref('')
const notice = ref<HTMLElement>()
let requestId = ''
let last = ''
useSeoMeta({ title: pl.legal.report, robots: 'noindex, nofollow' })

async function submit() {
  if (sending.value || receipt.value) return
  const body = JSON.stringify(data)
  if (body !== last) {
    requestId = crypto.randomUUID()
    last = body
  }
  sending.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch<{ id: string }>('/api/reports', {
      method: 'POST', body: { ...data, requestId }, retry: 0, timeout: 30000,
    })
    hasContact.value = !!data.email
    data.code = data.code.toUpperCase()
    receipt.value = result.id
    last = ''
    data.details = data.name = data.email = ''
    await nextTick()
    notice.value?.focus()
    window.scrollTo(0, 0)
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    if (status === 410) errorMessage.value = copy.none
    else if (status === 422) errorMessage.value = copy.invalid
    else if (status === 429) errorMessage.value = pl.form.slowDown
    else errorMessage.value = copy.error + ' ' + pl.contactEmail + '.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="wrap narrow section report-page">
    <section v-if="receipt" ref="notice" class="private-panel" tabindex="-1" role="status">
      <UIcon name="i-lucide-circle-check" />
      <h1>{{ copy.sent }}</h1>
      <p class="lead">{{ copy.received }} <strong>{{ data.code }}</strong>.</p>
      <p>{{ copy.receipt }} <strong>{{ receipt }}</strong>.</p>
      <p v-if="hasContact">{{ copy.reply }}</p>
      <NuxtLink class="button secondary compact" to="/rejestr">{{ pl.entry.back }}</NuxtLink>
    </section>
    <template v-else>
      <p class="eyebrow">{{ pl.publicRegistry }}</p>
      <h1>{{ pl.legal.report }}</h1>
      <p class="lead">{{ copy.lead }}</p>
      <form class="report-form" method="post" @submit.prevent="submit">
        <div class="field">
          <label for="report-code">{{ pl.entry.code }}</label>
          <input id="report-code" v-model.trim="data.code" name="code" maxlength="15" autocomplete="off" placeholder="ZA-000000000000"
            required pattern="[Zz][Aa]-[a-fA-F0-9]{12}" aria-describedby="code-hint" @blur="data.code = data.code.toUpperCase()">
          <small id="code-hint">{{ copy.codeHint }}</small>
        </div>
        <div class="field">
          <label for="report-details">{{ copy.details }}</label>
          <textarea id="report-details" v-model="data.details" name="details" :placeholder="copy.hint" minlength="5" maxlength="3000"
            required rows="6" aria-describedby="report-note" />
          <small id="report-note">{{ copy.safety }}</small>
        </div>
        <div class="field">
          <label for="report-name">{{ copy.name }} <span>({{ pl.form.optional }})</span></label>
          <input id="report-name" v-model.trim="data.name" name="name" autocomplete="name" maxlength="150">
        </div>
        <div class="field">
          <label for="report-email">{{ pl.form.email }} <span>({{ pl.form.optional }})</span></label>
          <input id="report-email" v-model.trim="data.email" type="email" name="email" autocomplete="email" maxlength="254" aria-describedby="report-contact">
          <small id="report-contact">{{ copy.contact }} <a class="text-link" href="/regulamin#zgloszenia" target="_blank" rel="noopener">{{ copy.terms }}</a>.</small>
        </div>
        <input v-model="data.website" hidden name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="consent">
          <input v-model="data.goodFaith" type="checkbox" name="goodFaith" required>
          <span>{{ copy.faith }}</span>
        </label>
        <p class="fine">{{ copy.privacy }} <a class="text-link" href="/polityka-prywatnosci" target="_blank" rel="noopener">{{ pl.owner.privacy }}</a>.</p>
        <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
        <button class="button" type="submit" :disabled="sending">{{ sending ? copy.sending : copy.submit }}</button>
      </form>
      <p class="fine">{{ copy.other }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>.</p>
    </template>
  </div>
</template>
