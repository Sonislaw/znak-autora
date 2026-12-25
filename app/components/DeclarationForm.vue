<script setup lang="ts">
import { categories, methods, termsVersion } from '#shared/registry'
import type { DeclarationFields, DeclarationInput } from '#shared/registry'

const props = defineProps<{ initial?: DeclarationFields, publishing: boolean, error: string }>()
const emit = defineEmits<{
  submit: [data: DeclarationInput & { email: string }]
  save: [data: DeclarationInput]
}>()
const { pl } = useAppConfig()
const { form, owner } = pl
const accepted = ref(false)
const email = ref('')
const fields = reactive({
  author: props.initial?.author ?? '',
  title: props.initial?.title ?? '',
  category: props.initial?.category ?? '',
  description: props.initial?.description ?? '',
  link: props.initial?.link ?? '',
  method: props.initial?.method ?? '',
  consent: false,
})

function submit() {
  if (!props.publishing && fields.consent && accepted.value) {
    const data = { ...fields, termsAccepted: accepted.value, termsVersion }
    if (props.initial) emit('save', data)
    else emit('submit', { ...data, email: email.value })
  }
}
</script>

<template>
  <form class="declaration" method="post" @submit.prevent="submit">
    <fieldset :disabled="publishing">
      <legend>1. {{ form.authorGroup }}</legend>
      <div class="field">
        <label for="author">{{ form.author }}</label>
        <input id="author" v-model="fields.author" name="author" autocomplete="name" maxlength="120" required pattern=".*\S.*">
      </div>
      <div v-if="!initial" class="field">
        <label for="email">{{ form.email }}</label>
        <input id="email" v-model.trim="email" type="email" name="email" autocomplete="email" maxlength="254" required aria-describedby="email-note">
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
    <label class="consent">
      <input v-model="accepted" type="checkbox" name="terms" required :disabled="publishing">
      <span>{{ owner.accept }} <a class="text-link" href="/regulamin" target="_blank" rel="noopener">{{ owner.terms }}</a> {{ owner.termsSuffix }}</span>
    </label>
    <p class="fine">{{ owner.information }} <a class="text-link" href="/polityka-prywatnosci" target="_blank" rel="noopener">{{ owner.privacy }}</a>.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button class="button" type="submit" :disabled="publishing">{{ publishing ? (initial ? owner.saving : form.pending) : (initial ? owner.save : form.submit) }}</button>
  </form>
</template>
