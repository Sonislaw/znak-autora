<script setup lang="ts">
defineProps<{ title?: string, text: string, code?: string }>()
const { pl } = useAppConfig()
</script>

<template>
  <div class="photo-invitation" :class="{ personal: code }">
    <div>
      <h3 v-if="title">{{ title }}</h3>
      <p>{{ text }}</p>
      <p class="fine"><UIcon name="i-lucide-lock-keyhole" aria-hidden="true" /> {{ pl.photo.privacy }}.</p>
    </div>
    <NuxtLink class="button" :class="code ? 'compact' : 'secondary'" :to="{ path: '/narzedzie', query: { kod: code } }">
      <UIcon name="i-lucide-image-plus" aria-hidden="true" /> {{ pl.photo.title }}
    </NuxtLink>
  </div>
</template>

<style scoped>
.photo-invitation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1.25rem 2rem;
  margin-top: clamp(2.5rem, 4vw, 3.5rem);
  border-top: 1px solid var(--line);
  padding-top: 2rem;
  text-wrap: pretty;
}

p {
  max-width: 43rem;
}

h3 + p, .fine {
  margin-top: .55rem;
}

.fine {
  display: flex;
  gap: .45rem;
  align-items: flex-start;
}

.fine .iconify {
  margin-top: .2rem;
}

.button {
  flex: none;
  max-width: 100%;
}

.personal {
  flex-direction: column;
  align-items: flex-start;
  margin-top: .6rem;
  padding-top: 0;
  border: 0;
  font-weight: 400;
}

@media (width <= 53rem) {
  .photo-invitation {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
