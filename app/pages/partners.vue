<script setup lang="ts">
definePageMeta({ path: '/partnerzy' })
const { pl } = useAppConfig()
const t = pl.partners
const { data, status, refresh } = await useFetch('/api/partners', { key: 'public-partners' })
const event = useRequestEvent()
if (event && status.value === 'error') setResponseStatus(event, 503)
usePublicPage(() => ({
  path: '/partnerzy', title: t.title, description: t.description, type: 'CollectionPage',
  noindex: status.value === 'error',
}))
</script>

<template>
  <article class="partners">
    <CommunityIntro :copy="t">
      <div class="partner-image">
        <img
          src="/images/partner-monogram.webp"
          srcset="/images/partner-monogram-512.webp 512w, /images/partner-monogram.webp 1143w"
          sizes="(max-width: 53rem) min(85vw, 28rem), min(33vw, 26rem)"
          width="1143" height="868" :alt="t.illustration" fetchpriority="high"
        >
      </div>
    </CommunityIntro>
    <section class="panel" :aria-label="t.title">
      <div class="wrap directory">
        <div v-if="status === 'error'" class="centered" role="alert">
          <p>{{ t.failed }}</p>
          <button type="button" class="button compact secondary" @click="refresh()">{{ pl.listing.retry }}</button>
        </div>
        <p v-else-if="status === 'pending'" class="centered" role="status">{{ pl.admin.wait }}</p>
        <ul v-else-if="data?.items.length">
          <li v-for="(partner, index) in data.items" :key="index">
            <h2>
              <a v-if="partner.link" :href="partner.link" rel="noopener noreferrer" target="_blank">
                {{ partner.name }} <UIcon name="i-lucide-arrow-up-right" />
              </a>
              <template v-else>{{ partner.name }}</template>
            </h2>
            <p v-if="partner.description">{{ partner.description }}</p>
            <p v-if="partner.city" class="city"><UIcon name="i-lucide-map-pin" /> {{ partner.city }}</p>
          </li>
        </ul>
        <p v-else class="centered empty-directory">
          {{ t.empty }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>.
        </p>
      </div>
    </section>
    <section class="wrap narrow centered join">
      <h2>{{ t.join }}</h2>
      <p class="lead">{{ t.invitation }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a> {{ t.closing }}</p>
      <NuxtLink class="button" to="/materialy">{{ t.materials }} <UIcon name="i-lucide-arrow-right" /></NuxtLink>
    </section>
  </article>
</template>

<style scoped>
.partners {
  overflow-wrap: anywhere;
}

.partner-image {
  position: relative;
  margin: .75rem .75rem 0 0;
}

.partner-image::before {
  position: absolute;
  content: "";
  inset: -.75rem -.75rem .75rem .75rem;
  border: 1px solid #ba9962;
}

.partner-image img {
  position: relative;
  width: 100%;
}

.directory, .join {
  padding-block: clamp(2.75rem, 5.5vw, 5rem);
}

.empty-directory {
  font: 550 clamp(1.7rem, 2.6vw, 2.3rem) / 1.25 var(--display);
  color: var(--pine);
  text-wrap: balance;
  max-width: 43rem;
  margin-inline: auto;
}

ul {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2rem clamp(2rem, 7vw, 6rem);
}

li {
  border-top: 1px solid var(--line);
  padding-top: 1.5rem;
}

li h2 {
  font-size: clamp(1.9rem, 3vw, 2.5rem);
}

li a:hover {
  text-decoration: underline;
  text-underline-offset: .15em;
}

li .iconify {
  font-size: .55em;
  color: var(--ochre);
}

li p {
  margin-top: .85rem;
  white-space: pre-line;
}

.city {
  color: var(--muted);
  font-size: .94rem;
  font-weight: 600;
}

.city .iconify {
  margin-right: .25rem;
  font-size: 1em;
}

@media (width <= 53rem) {
  .partner-image {
    width: min(94%, 28rem);
    justify-self: center;
  }

  ul {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
