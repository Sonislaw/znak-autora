<script setup lang="ts">
import { termsVersion, formattedDate } from '#shared/registry'

defineProps<{ title: string, sections: { title: string, paragraphs: string[], id?: string }[], version?: string }>()
const { pl } = useAppConfig()
const legal = pl.legal
function printDocument() {
  window.print()
}
</script>

<template>
  <article class="wrap narrow section legal">
    <p class="eyebrow">{{ pl.name }}</p>
    <h1>{{ title }}</h1>
    <p class="fine">{{ legal.version }} <time :datetime="version ?? termsVersion">{{ formattedDate(version ?? termsVersion) }}</time></p>
    <p>{{ legal.contact }} · <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a></p>
    <button class="button secondary compact" type="button" @click="printDocument">{{ legal.print }}</button>
    <section v-for="(section, index) in sections" :id="section.id" :key="section.title">
      <h2>{{ index + 1 }}. {{ section.title }}</h2>
      <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
      <p v-if="section.id === 'zgloszenia'">
        <NuxtLink class="text-link" to="/zglos-naruszenie">{{ legal.report }}</NuxtLink> ·
        <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>
      </p>
    </section>
    <p>
      <NuxtLink v-if="title === legal.termsTitle" class="text-link" to="/polityka-prywatnosci">{{ legal.privacyTitle }}</NuxtLink>
      <NuxtLink v-else class="text-link" to="/regulamin">{{ legal.termsTitle }}</NuxtLink>
    </p>
  </article>
</template>
