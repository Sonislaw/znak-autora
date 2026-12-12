<script setup lang="ts">
import { formatDate, reportActions, reportActionSchema, reportStates, statuses } from '#shared/deklaracje'
import type { Report, ReportAction } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage } from '~/utils/komunikaty'

const props = defineProps<{ view: 'owner' | 'moderator' }>()
const page = ref(1)
const { data, error, refresh } = await useFetch<{ reports: Report[], total: number, pageSize: number }>('/api/sprawy', {
  query: { view: props.view, page },
})
const active = ref<string>()
const selected = ref<ReportAction>()
const reason = ref('')
const attempt = ref<string>()
const busy = ref(false)
const interactive = ref(false)
const message = ref('')
const feedback = ref('')
onMounted(() => { interactive.value = true })
watch([reason, selected], () => { attempt.value = undefined })

function choose(report: Report, action: ReportAction) {
  active.value = report.id
  selected.value = action
  reason.value = ''
  feedback.value = ''
  attempt.value = undefined
}

async function submit() {
  if (!active.value || !selected.value || busy.value) return
  attempt.value ??= crypto.randomUUID()
  const parsed = reportActionSchema.safeParse({ action: selected.value, reason: reason.value, attempt: attempt.value })
  if (!parsed.success) {
    feedback.value = parsed.error.issues[0]?.message ?? 'Uzupełnij uzasadnienie.'
    return
  }
  feedback.value = ''
  message.value = ''
  busy.value = true
  try {
    await $fetch(`/api/sprawy/${active.value}`, { method: 'POST', body: parsed.data })
    active.value = undefined
    message.value = parsed.data.action === 'appeal' ? copy.report.appealSent : 'Zapisano czynność w historii sprawy.'
    await refresh()
  } catch (problem) {
    feedback.value = errorMessage(problem, 'Nie udało się zapisać czynności.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="error" class="paper flow">
      <p role="alert">Nie udało się odczytać zgłoszeń.</p>
      <UButton variant="outline" @click="refresh()">Spróbuj ponownie</UButton>
    </div>
    <p v-else-if="!data?.reports.length" class="paper muted">Brak zgłoszeń na tej stronie.</p>
    <details v-for="report in data?.reports" :key="report.id" class="paper">
      <summary class="cursor-pointer">
        <strong class="break-words">{{ report.title }}</strong>
        <span class="muted mt-2 ml-1 text-sm">{{ report.number }} · {{ reportStates[report.status] }}</span>
      </summary>
      <div class="mt-4 flow text-sm">
        <p><NuxtLink :to="`/d/${report.number}`" class="text-link">Otwórz deklarację</NuxtLink> · {{ statuses[report.entryStatus] }}</p>
        <dl class="space-y-3">
          <div>
            <dt class="font-bold">Rozbieżność</dt>
            <dd class="muted mt-1 break-words">{{ report.description }}</dd>
          </div>
          <div>
            <dt class="font-bold">Materiał na poparcie zgłoszenia</dt>
            <dd class="muted mt-1 break-all">{{ report.evidence }}</dd>
          </div>
        </dl>
        <ol v-if="report.events.length" class="divide-y divide-default border-y border-default">
          <li v-for="(change, index) in report.events" :key="index" class="space-y-1 py-3">
            <p><strong>{{ reportActions[change.action] }}</strong> · {{ formatDate(change.createdAt) }}</p>
            <p class="muted break-words">{{ change.reason }}</p>
          </li>
        </ol>
        <div v-if="report.actions.length" class="flex flex-wrap gap-2">
          <UButton v-for="action in report.actions" :key="action" size="sm" variant="outline" :disabled="busy || !interactive" @click="choose(report, action)">
            {{ reportActions[action] }}
          </UButton>
        </div>
        <form v-if="active === report.id && selected" class="space-y-3" @submit.prevent="submit">
          <UFormField :label="reportActions[selected]" name="reason"
            :description="selected === 'reply' ? copy.report.reply : selected === 'appeal' ? copy.report.appealHint : undefined" required>
            <UTextarea v-model="reason" :disabled="busy" :maxlength="800" :rows="3" class="w-full" placeholder="Wpisz uzasadnienie lub odpowiedź" />
          </UFormField>
          <p v-if="view === 'moderator' && ['suspend', 'withdraw', 'dismiss', 'request_correction', 'reverse'].includes(selected)" class="muted">
            Gdy zmieniasz status deklaracji, uzasadnienie pojawi się na publicznej stronie wpisu.
          </p>
          <p v-if="feedback" class="text-error" role="alert">{{ feedback }}</p>
          <UButton type="submit" :loading="busy">Zapisz czynność</UButton>
        </form>
      </div>
    </details>
    <p v-if="message" class="muted text-sm" role="status">{{ message }}</p>
    <StronicowanieWpisow v-if="data" v-model="page" :total="data.total" :page-size="data.pageSize" />
  </div>
</template>
