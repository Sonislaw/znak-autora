<script setup lang="ts">
defineProps<{ label: string }>()
const { pl } = useAppConfig()
const noticeId = useId()
</script>

<template>
  <span class="support-info">
    <slot />
    <a
      href="https://buycoffee.to/znak-autora"
      target="_blank" rel="noopener noreferrer"
      :aria-label="label + ' — ' + pl.support.newTab"
      :aria-describedby="noticeId"
      class="support-link"
    >
      <UIcon name="i-lucide-coffee" aria-hidden="true" />
      <span>{{ label }}</span>
      <UIcon name="i-lucide-arrow-up-right" aria-hidden="true" />
    </a>
    <span :id="noticeId" class="support-notice">{{ pl.support.notice }}</span>
  </span>
</template>

<style scoped>
.support-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: .85rem;
}

.support-notice {
  flex-basis: 100%;
  color: var(--support-notice-color, var(--muted));
  font-size: .9rem;
  line-height: 1.5;
  text-wrap: balance;
}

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
