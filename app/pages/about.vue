<script setup lang="ts">
definePageMeta({ path: '/o-projekcie' })
const { pl } = useAppConfig()
const mission = pl.mission
const { founder } = mission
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
        <p class="lead">
          {{ mission.photoIntro }}
          <NuxtLink class="text-link" to="/narzedzie">{{ mission.photoLink }}</NuxtLink>
          {{ mission.photoEnd }}
        </p>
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
    <section id="od-pomyslodawcy" class="wrap narrow section founder" aria-labelledby="founder-heading">
      <h2 id="founder-heading">{{ founder.title }}</h2>
      <FounderPortrait class="founder-portrait" :alt="founder.portraitAlt" />
      <p>
        {{ founder.opening }}
        <NuxtLink class="text-link" to="/d/ZA-7B2D65193456">{{ founder.link }}</NuxtLink>
        {{ founder.introduction }}
      </p>
      <p v-for="paragraph in founder.paragraphs" :key="paragraph">{{ paragraph }}</p>
      <p class="signature">{{ pl.legal.contact }}</p>
      <p class="postscript">
        <SupportLink :label="pl.support.founder">{{ pl.support.postscript }}</SupportLink>
      </p>
    </section>
    <section id="pytania" class="wrap narrow section faq">
      <h2>{{ pl.faq }}</h2>
      <details v-for="[question, answer] in mission.questions" :key="question">
        <summary>{{ question }} <UIcon name="i-lucide-plus" /></summary>
        <p>{{ answer }}</p>
      </details>
      <details>
        <summary>{{ mission.instagram.question }} <UIcon name="i-lucide-plus" /></summary>
        <p>
          {{ mission.instagram.start }}
          „<NuxtLink class="text-link" to="/narzedzie">{{ pl.photo.title }}</NuxtLink>”.
          {{ mission.instagram.steps }} {{ pl.photo.privacy }}.
        </p>
      </details>
      <NuxtLink class="button" to="/deklaracja">{{ pl.declare }}</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.founder {
  padding-bottom: clamp(2.75rem, 5vw, 4.5rem);
  border-bottom: 1px solid var(--line);
  font-size: clamp(1.0625rem, 1.3vw, 1.15rem);
  line-height: 1.75;
  text-wrap: pretty;
}

.founder h2 {
  margin-bottom: 2rem;
}

.founder-portrait {
  float: right;
  width: 12rem;
  margin: .25rem 0 1rem 2rem;
}

@media (width <= 38rem) {
  .founder-portrait {
    float: none;
    width: 10rem;
    margin: 0 auto 1.5rem;
  }
}

.founder p + p {
  margin-top: 1.2rem;
}

.signature {
  display: flex;
  align-items: center;
  gap: .85rem;
  color: var(--pine);
  font: italic 550 1.75rem / 1.25 var(--display);
}

.signature::before {
  content: "";
  width: 2rem;
  height: 1px;
  background: var(--ochre);
}

.postscript {
  font-size: 1rem;
}
</style>
