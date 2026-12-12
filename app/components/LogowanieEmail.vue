<script setup lang="ts">
import { emailSchema, codeSchema } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage, saveUnconfirmed } from '~/utils/komunikaty'

const emit = defineEmits<{ signedIn: [] }>()
const email = ref('')
const code = ref('')
const address = ref('')
const busy = ref(false)
const interactive = ref(false)
const sent = ref(false)
const error = ref('')
const codeInput = ref<{ inputRef?: HTMLInputElement }>()
onMounted(() => { interactive.value = true })

async function send() {
  if (busy.value) return
  const parsed = emailSchema.safeParse({ email: email.value.trim() })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Podaj adres e-mail.'
    return
  }
  error.value = ''
  busy.value = true
  try {
    await $fetch('/api/auth/code', { method: 'POST', body: parsed.data })
    address.value = parsed.data.email
    sent.value = true
    code.value = ''
    await nextTick()
    codeInput.value?.inputRef?.focus()
  } catch (problem) {
    error.value = saveUnconfirmed(problem) ? copy.account.offline : errorMessage(problem, 'Nie udało się wysłać kodu.')
  } finally {
    busy.value = false
  }
}

async function verify() {
  if (busy.value) return
  const parsed = codeSchema.safeParse({ email: address.value, code: code.value.trim() })
  if (!parsed.success) {
    error.value = parsed.error.issues[0]?.message ?? 'Podaj kod z wiadomości.'
    return
  }
  error.value = ''
  busy.value = true
  try {
    await $fetch('/api/auth/verify', { method: 'POST', body: parsed.data })
    emit('signedIn')
  } catch (problem) {
    error.value = saveUnconfirmed(problem) ? copy.account.offline : errorMessage(problem, 'Nie udało się zweryfikować kodu.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="max-w-md space-y-4">
    <form v-if="!sent" class="space-y-3" @submit.prevent="send">
      <UFormField :label="copy.account.email" name="email">
        <UInput v-model="email" type="email" autocomplete="email" class="w-full" required :disabled="busy || !interactive" />
      </UFormField>
      <UButton type="submit" :loading="busy" :disabled="!interactive">{{ copy.account.send }}</UButton>
    </form>
    <form v-else class="space-y-3" @submit.prevent="verify">
      <p class="muted text-sm" role="status">Kod wysłano na {{ address }}.</p>
      <UFormField :label="copy.account.code" name="code">
        <UInput ref="codeInput" v-model="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required :disabled="busy" />
      </UFormField>
      <div class="flex flex-wrap gap-2">
        <UButton type="submit" :loading="busy">{{ copy.account.verify }}</UButton>
        <UButton type="button" variant="ghost" :disabled="busy" @click="send">Wyślij ponownie</UButton>
        <UButton type="button" variant="ghost" :disabled="busy" @click="sent = false; error = ''">Zmień adres</UButton>
      </div>
    </form>
    <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>
  </div>
</template>
