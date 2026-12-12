<script setup lang="ts">
const props = defineProps<{ total: number, pageSize: number }>()
const page = defineModel<number>({ required: true })
const last = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
</script>

<template>
  <nav v-if="last > 1 || page > 1" class="flex flex-wrap items-center justify-between gap-3" aria-label="Strony wyników">
    <UButton color="neutral" variant="outline" leading-icon="i-lucide-arrow-left" :disabled="page === 1" @click="page--">Poprzednia</UButton>
    <span class="muted text-sm">Strona {{ page }} z {{ last }}</span>
    <UButton color="neutral" variant="outline" trailing-icon="i-lucide-arrow-right" :disabled="page >= last" @click="page++">Następna</UButton>
  </nav>
</template>
