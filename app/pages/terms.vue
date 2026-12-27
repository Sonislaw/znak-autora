<script setup lang="ts">
import { serviceTerms } from '#shared/registry'
definePageMeta({ path: '/regulamin' })
const { pl } = useAppConfig()
usePublicPage({ path: '/regulamin', title: pl.legal.termsTitle, description: pl.seo.terms })
</script>

<template>
  <LegalDocument :title="pl.legal.termsTitle" :sections="serviceTerms" />
</template>
