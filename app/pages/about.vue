<script setup lang="ts">
definePageMeta({ path: '/o-projekcie' })
const { pl } = useAppConfig()
const mission = pl.mission
usePublicPage({ path: '/o-projekcie', title: mission.title, description: mission.lead, type: 'AboutPage' })
</script>

<template>
  <div>
    <section class="wrap section about-intro">
      <div>
        <p class="eyebrow">{{ pl.about }}</p>
        <h1>{{ mission.title }}</h1>
        <p class="lead">{{ mission.lead }}</p>
        <p class="lead">{{ mission.body }}</p>
      </div>
      <AuthorIllustration />
    </section>
    <section class="section panel">
      <div class="wrap columns">
        <article v-for="value of mission.values" :key="value.title">
          <h2>{{ value.title }}</h2>
          <p>{{ value.text }}</p>
        </article>
      </div>
    </section>
    <section id="pytania" class="wrap narrow section faq">
      <h2>{{ pl.faq }}</h2>
      <details v-for="[question, answer] in mission.questions" :key="question">
        <summary>{{ question }} <UIcon name="i-lucide-plus" /></summary>
        <p>{{ answer }}</p>
      </details>
      <NuxtLink class="button" to="/deklaracja">{{ pl.declare }}</NuxtLink>
    </section>
  </div>
</template>
