<script setup lang="ts">
import { reasonSchema } from '#shared/deklaracje'
import type { Declaration } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage, saveUnconfirmed } from '~/utils/komunikaty'

useSeoMeta({ title: `${copy.account.title} | Znak Autora` })
const { availability, retryAvailability } = useDostepnosc()
const { data: session, refresh: refreshSession } = await useKonto()
const page = ref(1)
const { data, error, refresh, clear } = await useFetch<{ entries: Declaration[], total: number, pageSize: number }>('/api/moje-deklaracje', {
  query: { page },
  immediate: Boolean(!availability.value.demo && session.value?.signedIn && session.value.registryEnabled),
})
const selected = ref<string>()
const interactive = ref(false)
const reason = ref('')
const busy = ref(false)
const message = ref('')
const feedback = ref('')
onMounted(() => { interactive.value = true })

function selectWithdrawal(entry: Declaration) {
  selected.value = entry.number
  reason.value = ''
  feedback.value = ''
}

async function signedIn() {
  await refreshSession()
  if (session.value?.signedIn && session.value.registryEnabled) await refresh()
}

async function logout() {
  feedback.value = ''
  try {
    await $fetch('/api/auth/logout', { method: 'POST', body: {} })
    clear()
    await refreshSession()
  } catch (problem) {
    feedback.value = errorMessage(problem, 'Nie udało się wylogować.')
  }
}

async function withdraw(entry: Declaration) {
  if (busy.value) return
  const parsed = reasonSchema.safeParse({ reason: reason.value })
  if (!parsed.success) {
    feedback.value = parsed.error.issues[0]?.message ?? 'Podaj uzasadnienie.'
    return
  }
  feedback.value = ''
  message.value = ''
  busy.value = true
  try {
    await $fetch(`/api/deklaracje/${entry.number}/wycofaj`, { method: 'POST', body: parsed.data })
    selected.value = undefined
    message.value = copy.account.withdrawn
    await refresh()
  } catch (problem) {
    feedback.value = saveUnconfirmed(problem) ? copy.account.saveUnknown
      : errorMessage(problem, 'Nie udało się wycofać deklaracji.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="wrap page-section">
    <h1 class="page-title">{{ copy.account.title }}</h1>
    <div v-if="availability.demo" class="paper mt-6 max-w-2xl flow">
      <p class="muted">{{ copy.account.demo }}</p>
      <div class="flex flex-wrap gap-2">
        <UButton to="/utworz">{{ copy.account.demoTry }}</UButton>
        <UButton to="/rejestr" variant="outline">{{ copy.account.demoSee }}</UButton>
      </div>
    </div>
    <div v-else-if="!session?.signedIn" class="paper mt-6 max-w-xl flow">
      <template v-if="availability.signIn">
        <p>{{ copy.account.signIn }}</p>
        <LogowanieEmail @signed-in="signedIn" />
      </template>
      <template v-else>
        <p class="muted" role="status">{{ copy.account.offline }}</p>
        <UButton variant="outline" @click="retryAvailability()">{{ copy.availability.retry }}</UButton>
      </template>
    </div>
    <template v-else>
      <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p class="muted text-sm">{{ session.email }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton v-if="session.moderator" to="/moderacja" variant="outline">Moderacja</UButton>
          <UButton variant="ghost" color="neutral" @click="logout">Wyloguj się</UButton>
        </div>
      </div>
      <p v-if="feedback && !selected" class="mt-3 text-sm text-error" role="alert">{{ feedback }}</p>
      <div v-if="!session.registryEnabled" class="paper mt-4">
        <p class="muted">{{ copy.availability.registryOffline }}</p>
      </div>
      <div v-else class="mt-5 space-y-4">
        <div v-if="error" class="paper flow">
          <p role="alert">{{ copy.availability.registryOffline }}</p>
          <UButton variant="outline" @click="refresh()">{{ copy.availability.retry }}</UButton>
        </div>
        <div v-else-if="!data?.entries.length" class="paper flow">
          <p class="muted">{{ copy.account.empty }}</p>
          <UButton v-if="availability.publish" to="/utworz" trailing-icon="i-lucide-arrow-right">{{ copy.availability.liveCta }}</UButton>
        </div>
        <article v-for="entry in data?.entries" :key="entry.number" class="paper flow">
          <PozycjaRejestru :entry="entry" />
          <PobierzZnak :entry="entry" />
          <div v-if="['active', 'suspended'].includes(entry.status)" class="flex flex-wrap gap-2">
            <UButton v-if="entry.status === 'active' && availability.publish" :to="{ path: '/utworz', query: { korekta: entry.number } }" variant="ghost">{{ copy.account.correct }}</UButton>
            <UButton color="error" variant="ghost" :disabled="busy || !interactive" @click="selectWithdrawal(entry)">{{ copy.account.withdraw }}</UButton>
          </div>
          <form v-if="selected === entry.number" class="space-y-3 border-t border-default pt-4" @submit.prevent="withdraw(entry)">
            <h2 class="font-display text-lg font-bold">{{ copy.account.withdrawTitle }}</h2>
            <p class="muted text-sm">{{ copy.account.withdrawBody }}</p>
            <UFormField label="Powód wycofania" name="reason" required>
              <UTextarea v-model="reason" :disabled="busy" :maxlength="800" :rows="3" class="w-full" required />
            </UFormField>
            <p class="muted text-sm">Powód pojawi się na stronie wpisu.</p>
            <p v-if="feedback" class="text-sm text-error" role="alert">{{ feedback }}</p>
            <div class="flex flex-wrap gap-2">
              <UButton type="submit" color="error" :loading="busy">Potwierdź wycofanie</UButton>
              <UButton variant="outline" color="neutral" :disabled="busy" @click="selected = undefined; feedback = ''">{{ copy.account.cancel }}</UButton>
            </div>
          </form>
        </article>
        <p v-if="message" class="muted text-sm" role="status">{{ message }}</p>
        <StronicowanieWpisow v-if="data" v-model="page" :total="data.total" :page-size="data.pageSize" />
        <section class="mt-10 space-y-4" aria-labelledby="sprawy-title">
          <h2 id="sprawy-title" class="section-title">Zgłoszenia dotyczące moich deklaracji</h2>
          <SprawyZgloszen view="owner" />
        </section>
      </div>
    </template>
  </section>
</template>
