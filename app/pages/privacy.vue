<script setup lang="ts">
import { privacyNotice } from '#shared/registry'
definePageMeta({ path: '/polityka-prywatnosci' })
const { pl } = useAppConfig()
</script>

<template>
  <LegalDocument :title="pl.legal.privacyTitle" :sections="privacyNotice" />
</template>
