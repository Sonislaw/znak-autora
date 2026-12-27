<script setup lang="ts">
import type { DeclarationInput, EditableDeclaration } from '#shared/registry'

definePageMeta({ path: '/edycja' })
const { pl } = useAppConfig()
const owner = pl.owner
useSeoMeta({ title: owner.edit })
const entry = shallowRef<EditableDeclaration>()
const state = ref<'loading' | 'editing' | 'invalid' | 'unavailable' | 'deleted'>('loading')
const updated = useState('updated-code', () => '')
const error = ref('')
const busy = ref(false)
const hidden = ref(false)
const savedWhileHidden = ref(false)
const removing = ref(false)
const confirmation = ref('')
const code = ref('')
let editToken = ''

function close(next: typeof state.value) {
  entry.value = undefined
  editToken = ''
  state.value = next
}

onBeforeUnmount(() => close('invalid'))
usePrivateLink(async (token) => {
  if (!/^[a-f0-9]{64}$/.test(token)) return close('invalid')
  try {
    const data = await $fetch<{ entry: EditableDeclaration & { hidden?: boolean } }>('/api/ownership', {
      method: 'POST', body: { action: 'open', token }, retry: 0,
    })
    hidden.value = Boolean(data.entry.hidden)
    entry.value = data.entry
    code.value = data.entry.code
    editToken = token
    state.value = 'editing'
  } catch (cause) {
    close((cause as { statusCode?: number }).statusCode === 410 ? 'invalid' : 'unavailable')
  }
})

async function save(fields: DeclarationInput) {
  if (!editToken || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ code: string, hidden?: boolean }>('/api/ownership', {
      method: 'POST', body: { action: 'save', token: editToken, form: fields }, retry: 0,
    })
    clearNuxtData()
    if (result.hidden) {
      hidden.value = savedWhileHidden.value = true
      window.scrollTo(0, 0)
      return
    }
    updated.value = result.code
    await navigateTo('/d/' + result.code, { replace: true })
  } catch (cause) {
    const status = (cause as { statusCode?: number }).statusCode
    if (status === 410) close('invalid')
    else if (status === 422) error.value = pl.form.invalid
    else if (status === 429) error.value = pl.form.slowDown
    else error.value = owner.saveError
  } finally {
    busy.value = false
  }
}

async function erase() {
  if (!editToken || busy.value || confirmation.value !== code.value || !removing.value) return
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/ownership', {
      method: 'POST', body: { action: 'delete', token: editToken, code: confirmation.value }, retry: 0,
    })
    close('deleted')
    clearNuxtData()
    window.scrollTo(0, 0)
  } catch (cause) {
    if ((cause as { statusCode?: number }).statusCode === 410) close('invalid')
    else error.value = owner.deleteFailed
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="wrap section">
    <template v-if="state === 'editing' && entry">
      <div class="page-intro">
        <p class="eyebrow">{{ owner.private }} · {{ code }}</p>
        <h1>{{ owner.edit }}</h1>
        <p v-if="hidden" role="status" class="lead">{{ savedWhileHidden ? owner.hiddenSave : owner.hiddenInfo }}</p>
        <p v-else class="lead">{{ owner.editHelp }}</p>
      </div>
      <div class="with-aside">
        <div>
          <DeclarationForm :initial="entry" :publishing="busy || removing" :error="removing ? '' : error" @save="save" />
          <section class="removal">
            <h2>{{ owner.danger }}</h2>
            <p>{{ owner.deleteInfo }}</p>
            <div v-if="!removing" class="actions">
              <button type="button" class="text-link remove-link" :disabled="busy" @click="removing = true; error = ''">{{ owner.remove }}</button>
            </div>
            <form v-else method="post" @submit.prevent="erase">
              <div class="field">
                <label for="delete-code">{{ owner.typeCode }} <strong>{{ code }}</strong></label>
                <input id="delete-code" v-model.trim="confirmation" :pattern="code" maxlength="15" autocomplete="off" required>
              </div>
              <p v-if="error" class="error" role="alert">{{ error }}</p>
              <div class="actions">
                <button type="button" class="button secondary" :disabled="busy" @click="removing = false; error = ''; confirmation = ''">{{ owner.cancel }}</button>
                <button type="submit" class="button remove-confirm" :disabled="busy || confirmation !== code">{{ owner.deleteNow }}</button>
              </div>
            </form>
          </section>
        </div>
        <aside class="badge-panel sample-panel">
          <h2>{{ code }}</h2>
          <p>{{ owner.protectLink }}</p>
          <a v-if="!hidden" class="text-link" :href="'/d/' + code" target="_blank" rel="noopener">{{ owner.savedPage }}</a>
        </aside>
      </div>
    </template>
    <section v-else class="private-panel" aria-live="polite">
      <p class="eyebrow">{{ owner.private }}</p>
      <h1 v-if="state === 'loading'">{{ owner.opening }}</h1>
      <template v-else-if="state === 'deleted'">
        <h1>{{ owner.removed }}</h1>
        <p class="lead">{{ owner.erased }}</p>
        <NuxtLink class="button" to="/rejestr">{{ pl.browse }}</NuxtLink>
      </template>
      <template v-else>
        <h1>{{ state === 'unavailable' ? pl.error : owner.expired }}</h1>
        <p class="lead">{{ state === 'unavailable' ? owner.temporaryError : owner.editInvalid }}</p>
        <p v-if="state === 'invalid'">
          {{ owner.contact }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>
        </p>
        <NuxtLink class="button secondary compact" to="/rejestr">{{ pl.browse }}</NuxtLink>
      </template>
    </section>
  </div>
</template>
