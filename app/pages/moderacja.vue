<script setup lang="ts">
import copy from '#shared/teksty-pl.json' with { type: 'json' }

useSeoMeta({ title: 'Moderacja | Znak Autora' })
const { data: session, refresh } = await useKonto()
const { availability } = useDostepnosc()
</script>

<template>
  <section class="wrap page-section">
    <h1 class="page-title">Moderacja</h1>
    <p class="muted mt-3">Rozpatrz rozbieżności, poproś o wyjaśnienie i zapisz uzasadnienie decyzji.</p>
    <div class="mt-7">
      <SprawyZgloszen v-if="!availability.demo && session?.moderator" view="moderator" />
      <div v-else-if="availability.signIn && !session?.signedIn" class="paper max-w-xl">
        <LogowanieEmail @signed-in="refresh()" />
      </div>
      <p v-else class="paper muted">{{ availability.demo ? copy.account.demo : session?.signedIn ? 'Kolejka zgłoszeń jest dostępna dla uprawnionych moderatorów.' : copy.account.offline }}</p>
    </div>
  </section>
</template>
