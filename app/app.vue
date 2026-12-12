<script setup lang="ts">
import { availabilityKey } from '#shared/dostepnosc'
import type { ServiceAvailability } from '#shared/dostepnosc'

await useFetch<ServiceAvailability>('/api/session', { key: availabilityKey, query: { view: 'availability' } })
</script>

<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
