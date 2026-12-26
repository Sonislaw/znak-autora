<script setup lang="ts">
import { categories, descriptionLimit, methods, termsVersion } from '#shared/registry'
import type { DeclarationFields, DeclarationInput } from '#shared/registry'

const props = defineProps<{ initial?: DeclarationFields, submitted?: boolean, publishing: boolean, error: string }>()
const emit = defineEmits<{
  submit: [data: DeclarationInput & { email: string }]
  save: [data: DeclarationInput]
}>()
const { pl } = useAppConfig()
const { form, owner } = pl
const fields = reactive({
  author: props.initial?.author ?? '',
  title: props.initial?.title ?? '',
  category: props.initial?.category ?? '',
  description: props.initial?.description ?? '',
  link: props.initial?.link ?? '',
  method: props.initial?.method ?? '',
  email: '',
  consent: false,
  termsAccepted: false,
})
const { hasDraft, persistent, clearDraft } = useDeclarationDraft(fields, () => !props.initial && !props.submitted)

function resetForm() {
  if (window.confirm(form.confirmClear)) clearDraft()
}

function submit() {
  if (!props.publishing && fields.consent && fields.termsAccepted) {
    const { email, ...editable } = fields
    if (props.initial) emit('save', { ...editable, termsVersion })
    else emit('submit', { ...editable, email, termsVersion })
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
        <textarea id="description" v-model="fields.description" name="description" :placeholder="form.hint" :maxlength="descriptionLimit" rows="7" aria-describedby="description-count" />
        <small id="description-count" class="character-count">{{ fields.description.length }} / {{ descriptionLimit }} {{ form.characters }}</small>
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
      <input v-model="fields.termsAccepted" type="checkbox" name="terms" required :disabled="publishing">
      <span>{{ owner.accept }} <NuxtLink class="text-link" to="/regulamin" :target="initial ? '_blank' : undefined" rel="noopener">{{ owner.terms }}</NuxtLink> {{ owner.termsSuffix }}</span>
    </label>
    <p class="fine">{{ owner.information }} <NuxtLink class="text-link" to="/polityka-prywatnosci" :target="initial ? '_blank' : undefined" rel="noopener">{{ owner.privacy }}</NuxtLink>.</p>
    <div v-if="!initial && hasDraft" class="draft-note fine">
      <span>{{ persistent ? form.draftHint : form.draftMemory }}</span>
      <button class="text-link" type="button" :disabled="publishing" @click="resetForm">{{ form.clearDraft }}</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button class="button" type="submit" :disabled="publishing">{{ publishing ? (initial ? owner.saving : form.pending) : (initial ? owner.save : form.submit) }}</button>
  </form>
</template>
