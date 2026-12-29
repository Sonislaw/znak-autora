<script setup lang="ts">
import { banners, promotionPath, socialGraphics } from '#shared/promotions'

definePageMeta({ path: '/materialy' })
const { pl } = useAppConfig()
const t = pl.materials
usePublicPage({
  path: '/materialy', title: t.title, description: t.description,
  image: promotionPath(socialGraphics[2]), imageAlt: t.alt, type: 'CollectionPage',
})
</script>

<template>
  <article class="campaign">
    <CommunityIntro :copy="t">
      <template #afterIntro>
        <SupportLink class="support" :label="pl.support.materials" />
      </template>
      <div class="prints" aria-hidden="true">
        <img :src="promotionPath(socialGraphics[0], true)" width="780" height="780" alt="" fetchpriority="high">
      </div>
    </CommunityIntro>

    <section class="panel">
      <div class="wrap collection">
        <h2>{{ t.socialTitle }}</h2>
        <p>{{ t.social }}</p>
        <div class="social">
          <figure v-for="asset in socialGraphics" :key="asset.format">
            <div class="poster">
              <img :src="promotionPath(asset, true)" :width="asset.width" :height="asset.height" :alt="t.alt" loading="lazy">
            </div>
            <figcaption>
              <h3>{{ t.formats[asset.format] }}</h3>
              <p>{{ asset.width }} × {{ asset.height }} px</p>
              <a class="button secondary compact" :href="promotionPath(asset)" :download="'znak-autora-' + promotionPath(asset).split('/').pop()"
                :aria-label="t.download + ' — ' + t.formats[asset.format] + ' ' + asset.width + ' × ' + asset.height">
                <UIcon name="i-lucide-download" /> {{ t.download }}
              </a>
            </figcaption>
          </figure>
        </div>
        <PhotoInvitation v-bind="t.photo" />
      </div>
    </section>

    <section class="wrap collection banners">
      <h2>{{ t.bannersTitle }}</h2>
      <p>{{ t.banners }}</p>
      <PromotionBanner v-for="asset in banners" :key="asset.width" :asset="asset" />
    </section>

    <section class="panel">
      <div class="wrap text-row">
        <h2>{{ t.termsTitle }}</h2>
        <p>{{ t.terms }}</p>
      </div>
    </section>
    <section class="wrap text-row">
      <h2>{{ t.supportTitle }}</h2>
      <div>
        <p>{{ t.support }} <a class="text-link" :href="'mailto:' + pl.contactEmail">{{ pl.contactEmail }}</a>.</p>
        <NuxtLink class="button" to="/partnerzy">{{ t.view }} <UIcon name="i-lucide-arrow-right" /></NuxtLink>
      </div>
    </section>
  </article>
</template>

<style scoped>
.campaign {
  --padded: clamp(2.75rem, 5.5vw, 5rem);

  overflow-wrap: anywhere;
}

.support {
  margin-top: 1rem;
}

.prints {
  width: 83%;
  margin: 8% auto;
  position: relative;
  isolation: isolate;
  transform: rotate(5deg);
}

.prints::before, .prints::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
}

.prints::before {
  background: var(--pine);
  transform: rotate(-15deg);
  outline: 1px solid #d5ad66;
  outline-offset: -.75rem;
  box-shadow: .2rem .7rem 1.5rem #3b271f23;
}

.prints::after {
  background: var(--light);
  border: 1px solid var(--line);
  transform: rotate(-7deg);
}

.prints img {
  box-shadow: .25rem .4rem 1.35rem #3b271f26;
}

.collection, .text-row {
  padding-block: var(--padded);
}

h2 {
  font-size: clamp(2.15rem, 3.4vw, 3rem);
}

.collection > p, .text-row p {
  font-size: clamp(1rem, 1.25vw, 1.125rem);
  text-wrap: pretty;
}

.collection > p {
  max-width: 46rem;
  margin-block: 1rem 2.4rem;
}

.social {
  display: grid;
  grid-template-columns: 1fr .8fr 1.25fr;
  gap: clamp(1rem, 3vw, 2.5rem);
  text-align: center;
}

.social figure {
  min-width: 0;
}

.poster {
  display: flex;
  align-items: center;
  justify-content: center;
  height: clamp(16rem, 27vw, 21rem);
}

.poster img {
  width: auto;
  max-height: 100%;
  box-shadow: 0 .45rem 1.2rem #3b271f1a;
}

figcaption {
  margin-top: 1.6rem;
}

.social figcaption p {
  margin-block: .4rem 1.1rem;
  font-variant-numeric: tabular-nums;
}

.banners {
  padding-bottom: calc(var(--padded) - 2rem);
}

.text-row {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 1.3rem clamp(3rem, 6vw, 6rem);
}

.text-row .button {
  margin-top: 1.75rem;
}

@media (width <= 53rem) {
  .prints {
    display: none;
  }

  .text-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (width <= 44rem) {
  .social {
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
  }

  .social figure + figure {
    border-top: 1px solid var(--line);
    padding-top: 2rem;
  }

  .poster {
    height: auto;
  }

  .poster img {
    max-height: 22rem;
    max-width: min(100%, 26rem);
  }

  .social h3 {
    font-size: 1.9rem;
  }
}
</style>
