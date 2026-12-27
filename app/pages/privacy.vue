<script setup lang="ts">
import { privacyNotice } from '#shared/registry'
definePageMeta({ path: '/polityka-prywatnosci' })
const { pl } = useAppConfig()
usePublicPage({ path: '/polityka-prywatnosci', title: pl.legal.privacyTitle, description: pl.seo.privacy })
</script>

<template>
  <LegalDocument :title="pl.legal.privacyTitle" :sections="privacyNotice" />
</template>
