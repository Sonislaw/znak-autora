<script setup lang="ts">
import { serviceTerms } from '#shared/registry'
definePageMeta({ path: '/regulamin' })
const { pl } = useAppConfig()
</script>

<template>
  <LegalDocument :title="pl.legal.termsTitle" :sections="serviceTerms" />
</template>
