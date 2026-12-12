<script setup lang="ts">
import { reportSchema } from '#shared/deklaracje'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import { errorMessage } from '~/utils/komunikaty'

const props = defineProps<{ number: string }>()
const description = ref('')
const evidence = ref('')
const reference = ref('')
const feedback = ref('')
const attempt = ref<string>()
const busy = ref(false)
const interactive = ref(false)
onMounted(() => { interactive.value = true })
watch([description, evidence], () => { attempt.value = undefined })

async function submit() {
  if (busy.value) return
  feedback.value = ''
  attempt.value ??= crypto.randomUUID()
  const parsed = reportSchema.safeParse({ attempt: attempt.value, description: description.value, evidence: evidence.value })
  if (!parsed.success) {
    feedback.value = parsed.error.issues[0]?.message ?? 'Uzupełnij zgłoszenie.'
    return
  }
  busy.value = true
  try {
    const result = await $fetch<{ reference: string }>(`/api/deklaracje/${props.number}/zgloszenia`, { method: 'POST', body: parsed.data })
    reference.value = result.reference
  } catch (problem) {
    feedback.value = errorMessage(problem, 'Nie udało się przyjąć zgłoszenia. Spróbuj ponownie.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <details class="paper">
    <summary class="cursor-pointer font-bold">{{ copy.report.action }}</summary>
    <div v-if="reference" class="mt-4 space-y-2 text-sm" role="status">
      <p>{{ copy.report.sent }}</p>
      <p class="muted break-all">Numer sprawy {{ reference }}.</p>
    </div>
    <form v-else class="mt-4 flow" @submit.prevent="submit">
      <h2 class="font-display text-xl font-bold">{{ copy.report.title }}</h2>
      <p class="muted text-sm">{{ copy.report.hint }}</p>
      <p class="muted text-sm">{{ copy.report.example }}</p>
      <UFormField label="Opis rozbieżności" name="description" required>
        <UTextarea v-model="description" :disabled="busy || !interactive" :maxlength="2000" :rows="4" class="w-full" required />
      </UFormField>
      <UFormField label="Materiał na poparcie zgłoszenia" name="evidence" description="Podaj źródło lub opisz, na czym opierasz zgłoszenie." required>
        <UTextarea v-model="evidence" :disabled="busy || !interactive" :maxlength="1000" :rows="3" placeholder="Podaj link lub opisz materiał" class="w-full" required />
      </UFormField>
      <p class="muted text-sm">Zgłoszenie i materiał widzą moderatorzy. Po udostępnieniu sprawy twórcy zobaczy je także właściciel wpisu.</p>
      <p v-if="feedback" class="text-sm text-error" role="alert">{{ feedback }}</p>
      <UButton type="submit" :loading="busy" :disabled="!interactive">{{ copy.report.send }}</UButton>
    </form>
  </details>
</template>
