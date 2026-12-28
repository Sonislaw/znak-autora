<script setup lang="ts">
defineProps<{ alt: string }>()
</script>

<template>
  <img
    src="/images/andrzej-sobczyk.webp"
    :alt="alt"
    width="480"
    height="480"
    loading="lazy"
    decoding="async"
  >
</template>

<style scoped>
img {
  padding: .3rem;
  border: 1px solid var(--line);
  border-radius: 50%;
}
</style>
