<script setup lang="ts">
import { technicalTasks } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

const { availability, createLabel } = useDostepnosc()
const cases = [
  { title: copy.rules.autoTitle, body: copy.rules.autoBody },
  { title: copy.rules.borderTitle, body: copy.rules.borderBody, note: copy.rules.ideas },
  { title: copy.rules.revisionTitle, body: copy.rules.revisionBody },
]
useSeoMeta({ title: `${copy.rules.title} | Zasady 0.1`, description: copy.rules.intro })
</script>

<template>
  <section class="wrap page-section max-w-[54rem]">
    <p class="label mb-3">Zasady 0.1</p>
    <h1 class="page-title">{{ copy.rules.title }}</h1>
    <p class="muted mt-4 text-lg leading-relaxed">{{ copy.rules.intro }}</p>
    <UButton class="mt-5" href="/Znak-Autora-zasady-0.1.pdf" download="Znak-Autora-zasady-0.1.pdf" leading-icon="i-lucide-download">
      {{ copy.rules.pdf }}
    </UButton>
    <div class="mt-10 space-y-7">
      <article class="paper flow">
        <h2 class="section-title text-2xl">{{ copy.rules.noneTitle }}</h2>
        <p>{{ copy.rules.noneBody }}</p>
      </article>
      <article class="paper flow">
        <h2 class="section-title text-2xl">{{ copy.rules.assistTitle }}</h2>
        <p>{{ copy.rules.assistBody }}</p>
      </article>
      <article v-for="example in cases" :key="example.title" class="paper flow">
        <h2 class="section-title text-2xl">{{ example.title }}</h2>
        <p>{{ example.body }}</p>
        <p v-if="example.note" class="muted">{{ example.note }}</p>
      </article>
      <article class="paper flow">
        <h2 class="section-title text-2xl">Dozwolone czynności</h2>
        <dl class="grid gap-5 sm:grid-cols-2">
          <div v-for="task in technicalTasks" :key="task.id">
            <dt class="font-bold">{{ task.label }}</dt>
            <dd class="muted mt-1 text-sm leading-relaxed">{{ copy.taskHints[task.id] }}</dd>
          </div>
        </dl>
      </article>
    </div>
    <UButton to="/utworz" class="mt-7" trailing-icon="i-lucide-arrow-right">{{ createLabel }}</UButton>
    <p v-if="!availability.publish" class="muted mt-3 text-sm">{{ availability.demo ? copy.availability.demoNotice : copy.availability.issueOffline }}</p>
  </section>
</template>
