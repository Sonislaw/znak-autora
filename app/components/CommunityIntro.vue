<script setup lang="ts">
defineProps<{ copy: { title: string, subtitle: string, intro: string } }>()
</script>

<template>
  <header class="wrap introduction">
    <div>
      <h1>{{ copy.title }}</h1>
      <p class="subtitle">{{ copy.subtitle }}</p>
      <p class="lead">{{ copy.intro }}</p>
      <slot name="afterIntro" />
    </div>
    <slot />
  </header>
</template>

<style scoped>
.introduction {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(2.5rem, 6vw, 6rem);
  padding-block: clamp(3rem, 6vw, 5.5rem);
}

h1 {
  font-size: clamp(2.8rem, 5.3vw, 4.5rem);
}

.subtitle {
  margin-top: .9rem;
  font: italic 500 clamp(1.7rem, 2.5vw, 2.25rem) / 1.15 var(--display);
  color: var(--pine);
  letter-spacing: -.02em;
  text-wrap: balance;
}

.lead {
  font-size: clamp(1.0625rem, 1.3vw, 1.15rem);
}

@media (width <= 53rem) {
  .introduction {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }
}
</style>
