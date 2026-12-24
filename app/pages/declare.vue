<script setup lang="ts">
import { categories, methods } from '#shared/registry'

definePageMeta({ path: '/deklaracja' })
const { pl } = useAppConfig()
const form = pl.form
useSeoMeta({ title: pl.declare, description: form.lead, ogTitle: pl.declare, ogDescription: form.lead })

const fields = reactive({
  author: '', email: '', title: '', category: '',
  description: '', link: '', method: '', consent: false,
})
const publishing = ref(false)
const errorMessage = ref('')
const justPublished = useState<string>('published-code', () => '')
let requestId = ''
let previousBody = ''

async function publish() {
  if (publishing.value) return
  const body = JSON.stringify(fields)
  if (previousBody !== body) {
    requestId = crypto.randomUUID()
    previousBody = body
  }
  publishing.value = true
  errorMessage.value = ''
  try {
    const { code } = await $fetch('/api/registry', { method: 'POST', body: { ...fields, requestId } })
    justPublished.value = code
    await navigateTo('/d/' + code, { replace: true })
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
    <div class="page-intro">
      <p class="eyebrow">{{ form.eyebrow }}</p>
      <h1>{{ pl.declare }}</h1>
      <p class="lead">{{ form.lead }}</p>
    </div>
    <div class="with-aside">
      <form class="declaration" @submit.prevent="publish">
        <fieldset :disabled="publishing">
          <legend>1. {{ form.authorGroup }}</legend>
          <div class="field">
            <label for="author">{{ form.author }}</label>
            <input id="author" v-model="fields.author" name="author" autocomplete="name" maxlength="120" required pattern=".*\S.*">
          </div>
          <div class="field">
            <label for="email">{{ form.email }}</label>
            <input id="email" v-model.trim="fields.email" type="email" name="email" autocomplete="email" maxlength="254" required aria-describedby="email-note">
            <small id="email-note">{{ form.emailHint }}</small>
          </div>
        </fieldset>

        <fieldset :disabled="publishing">
          <legend>2. {{ form.work }}</legend>
          <div class="field">
            <label for="title">{{ form.title }}</label>
            <input id="title" v-model="fields.title" name="title" maxlength="180" required pattern=".*\S.*">
          </div>
          <div class="field">
            <label for="category">{{ form.category }}</label>
            <div class="select-wrap">
              <select id="category" v-model="fields.category" name="category" required>
                <option disabled value="">{{ form.select }}</option>
                <option v-for="category in categories" :key="category" :value="category">{{ pl.fields[category] }}</option>
              </select>
              <UIcon name="i-lucide-chevron-down" />
            </div>
          </div>
          <div class="field">
            <label for="description">{{ form.description }} <span>({{ form.optional }})</span></label>
            <textarea id="description" v-model="fields.description" name="description" :placeholder="form.hint" maxlength="1000" rows="4" />
          </div>
          <div class="field">
            <label for="link">{{ form.link }} <span>({{ form.optional }})</span></label>
            <input id="link" v-model.trim="fields.link" name="link" type="url" pattern="https?://.+" placeholder="https://" maxlength="2048">
          </div>
        </fieldset>

        <fieldset :disabled="publishing">
          <legend>3. {{ pl.landing.processTitle }}</legend>
          <label v-for="method in methods" :key="method" class="method-option">
            <input v-model="fields.method" type="radio" name="method" :value="method" required>
            <span>
              <strong>{{ pl.methods[method].title }}</strong>
              <span>{{ pl.methods[method].text }}</span>
            </span>
          </label>
        </fieldset>

        <label class="consent">
          <input v-model="fields.consent" type="checkbox" name="consent" required :disabled="publishing">
          <span>{{ form.consent }}</span>
        </label>
        <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
        <button class="button" type="submit" :disabled="publishing">{{ publishing ? form.pending : form.submit }}</button>
      </form>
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
</template>
