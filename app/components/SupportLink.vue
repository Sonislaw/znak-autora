<script setup lang="ts">
defineProps<{ label: string }>()
const { pl } = useAppConfig()
</script>

<template>
  <a
    href="https://buycoffee.to/znak-autora"
    target="_blank" rel="noopener noreferrer"
    :aria-label="label + ' — ' + pl.support.newTab"
    class="support-link"
  >
    <UIcon name="i-lucide-coffee" aria-hidden="true" />
    <span>{{ label }}</span>
    <UIcon name="i-lucide-arrow-up-right" aria-hidden="true" />
  </a>
</template>

<style scoped>
.support-link {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  max-width: 100%;
  min-height: 2.75rem;
  vertical-align: middle;
  font-weight: 650;
}

.support-link span {
  text-decoration: underline;
  text-underline-offset: .25em;
  text-decoration-thickness: 1px;
}

.support-link:is(:hover, :focus-visible) span {
  text-decoration-thickness: 2px;
}

.support-link .iconify:last-child {
  width: 1em;
  height: 1em;
}
</style>
