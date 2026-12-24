<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()
const { pl } = useAppConfig()
</script>

<template>
  <main class="wrap section">
    <p class="eyebrow">{{ pl.name }} · {{ error.statusCode }}</p>
    <h1>{{ error.statusCode === 404 ? pl.notFound : pl.error }}</h1>
    <button class="button" type="button" @click="clearError({ redirect: '/' })">{{ pl.home }}</button>
  </main>
</template>
