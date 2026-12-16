<script setup lang="ts">
const title = 'Znak Autora | Publiczne deklaracje użycia AI'
const description = 'Znak Autora pomaga twórcom pokazać, czy i do czego użyli AI przy tworzeniu pracy. Każda opublikowana deklaracja ma własny adres i kod QR.'

useHead({
  htmlAttrs: { lang: 'pl' },
  link: [{ rel: 'icon', href: '/images/author-mark-green.svg', type: 'image/svg+xml' }],
})

useSeoMeta({ title, description, ogTitle: title, ogDescription: description })
</script>

<template>
  <header class="masthead">
    <div class="page-width masthead-inner">
      <a class="wordmark" href="#">
        <img src="/images/author-mark-green.svg" alt="" width="52" height="27">
        <span class="wordmark-copy">
          <span>Znak Autora</span>
          <span class="wordmark-tagline">Za tym dziełem stoi człowiek</span>
        </span>
      </a>

      <nav class="site-nav" aria-label="Główna">
        <a href="#">O projekcie</a>
        <a href="#">Rejestr deklaracji</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero" aria-labelledby="page-title">
      <div class="page-width hero-layout">
        <div class="hero-copy">
          <h1 id="page-title"><span>Jaka była</span> <span>rola AI</span> <span>w&nbsp;tej pracy?</span></h1>
          <p>
            Znak Autora to serwis, w którym twórcy mogą zadeklarować,
            czy i do czego użyli AI przy tworzeniu pracy.
          </p>
        </div>

        <figure class="hero-figure">
          <img
            class="hero-photo"
            src="/images/willow-linocut.webp"
            alt="Zielony linoryt z wierzbą na arkuszu papieru"
            width="1120"
            height="1400"
            fetchpriority="high"
          >
          <figcaption class="print-label">
            <img
              src="/images/author-mark-qr.svg"
              alt="Kod QR do znakautora.pl z hasłem „Za tym dziełem stoi człowiek”"
              width="888"
              height="953"
            >
            <span>Przykład oznaczenia pracy</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <section class="page-width details" aria-labelledby="details-title">
      <div class="details-intro">
        <h2 id="details-title">Informacja od&nbsp;twórcy</h2>
        <p>
          Z wpisu dowiesz się, kto złożył deklarację, której pracy dotyczy i&nbsp;jaką rolę odegrała AI.
          Za treść deklaracji odpowiada twórca.
        </p>
        <p class="project-motto">Za&nbsp;twórczością, za&nbsp;człowiekiem, za&nbsp;autentycznością.</p>
      </div>

      <div class="access-list">
        <div class="access-item">
          <h3>Kod QR obok znaku</h3>
          <p>
            Każda opublikowana deklaracja ma własny publiczny adres i&nbsp;kod QR,
            który prowadzi prosto do wpisu. Twórca może umieścić kod obok znaku
            na pracy lub w&nbsp;druku.
          </p>
        </div>

        <div class="access-item">
          <h3>Publiczny rejestr</h3>
          <p>Wszystkie opublikowane deklaracje będzie można wyszukać w&nbsp;jednym miejscu.</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="page-width footer-inner">
      <div class="wordmark">
        <img src="/images/author-mark-white.svg" alt="" width="52" height="27">
        <span>Znak Autora</span>
      </div>
      <span class="footer-domain">znakautora.pl</span>
    </div>
  </footer>
</template>

<style>
@font-face {
  font-family: 'Hedvig Letters Serif';
  src: url('/fonts/hedvig-letters-serif-latin.woff2') format('woff2');
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

@font-face {
  font-family: 'Hedvig Letters Serif';
  src: url('/fonts/hedvig-letters-serif-latin-ext.woff2') format('woff2');
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}

@font-face {
  font-family: 'Public Sans';
  src: url('/fonts/public-sans-latin.woff2') format('woff2');
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

@font-face {
  font-family: 'Public Sans';
  src: url('/fonts/public-sans-latin-ext.woff2') format('woff2');
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}

:root {
  --paper: #f2f5ef;
  --brand-green: #064738;
  --deep-green: #12392e;
  --ink: #15362d;
  --tinted-ink: #344c43;
  --light-ink: #dce7da;
  --label-paper: #e1e9be;
  --rule: #a7b3a5;
  --display-font: 'Hedvig Letters Serif', Georgia, serif;
  --body-font: 'Public Sans', system-ui, sans-serif;
  --gutter: clamp(1.25rem, 5.5vw, 5.5rem);
}

*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font: 1rem / 1.65 var(--body-font);
}

::selection {
  background: var(--label-paper);
  color: var(--ink);
}

a {
  color: inherit;
  text-underline-offset: 0.24em;
}

a:focus-visible {
  outline: 2px solid currentcolor;
  outline-offset: 4px;
}

a img {
  display: block;
}

.page-width {
  width: min(91rem, 100% - var(--gutter) * 2);
  margin-inline: auto;
}

.masthead-inner,
.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 1.5rem;
  row-gap: 0.125rem;
}

.masthead-inner {
  min-block-size: 4.875rem;
  padding-block: 0.5rem;
}

.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  min-block-size: 2.75rem;
  font-size: 1.0625rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-decoration: none;
}

.wordmark img {
  flex: none;
  width: 3.25rem;
  height: auto;
}

.wordmark-copy {
  display: grid;
  gap: 0.1875rem;
  line-height: 1.15;
}

.wordmark-tagline {
  color: var(--tinted-ink);
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.3;
  letter-spacing: normal;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 clamp(1rem, 3vw, 2.5rem);
}

.site-nav a {
  display: inline-flex;
  align-items: center;
  min-block-size: 2.75rem;
  font-size: 0.9375rem;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-color: transparent;
}

.site-nav a:hover {
  text-decoration-color: currentcolor;
}

.hero,
.site-footer {
  background: var(--deep-green);
  color: var(--paper);
}

.hero-layout {
  display: grid;
  grid-template-columns: 1.08fr 1fr;
  min-block-size: clamp(35rem, 44vw, 46rem);
}

.hero-copy {
  align-self: center;
  padding-block: clamp(3rem, 6vw, 6rem);
  padding-inline-end: clamp(1.5rem, 5vw, 5.5rem);
}

.hero h1,
.details h2 {
  margin: 0;
  font-family: var(--display-font);
  font-weight: 400;
  letter-spacing: -0.035em;
}

.hero h1 {
  font-size: clamp(3.125rem, 6.35vw, 6rem);
  line-height: 1.01;
}

.hero h1 span {
  display: block;
}

.hero-copy p {
  max-inline-size: 35ch;
  margin: 1.75rem 0 0;
  color: var(--light-ink);
  font-size: clamp(1.0625rem, 1.45vw, 1.25rem);
  line-height: 1.55;
}

.hero-figure {
  position: relative;
  margin: 0;
  background: var(--brand-green);
}

.hero-photo {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 70%;
}

.print-label {
  position: absolute;
  inset-inline-end: clamp(0.75rem, 2.5vw, 2.25rem);
  inset-block-end: clamp(0.75rem, 2.5vw, 2.25rem);
  width: clamp(10rem, 15vw, 13rem);
  max-inline-size: calc(100% - 1.5rem);
  background: var(--label-paper);
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
}

.print-label img {
  display: block;
  width: 100%;
  height: auto;
}

.print-label span {
  display: block;
  padding: 0.625rem 0.5rem;
  text-align: center;
  text-wrap: balance;
}

.details {
  display: grid;
  grid-template-columns: 1.08fr 1fr;
  padding-block: clamp(3.5rem, 7vw, 7rem);
}

.details-intro {
  padding-inline-end: clamp(1.5rem, 5vw, 5.5rem);
}

.details h2 {
  max-inline-size: 14ch;
  font-size: clamp(2.5rem, 4.3vw, 4.25rem);
  line-height: 1.04;
}

.details p {
  max-inline-size: 53ch;
  margin: 0;
  color: var(--tinted-ink);
}

.details-intro p {
  margin-block-start: 1.25rem;
  font-size: 1.0625rem;
}

.details .project-motto {
  color: var(--brand-green);
  font-weight: 700;
  text-wrap: pretty;
}

.access-list {
  border-block-end: 1px solid var(--rule);
}

.access-item {
  display: grid;
  grid-template-columns: minmax(7.5rem, 0.85fr) minmax(0, 1.5fr);
  align-items: baseline;
  gap: 0.5rem 1.375rem;
  padding-block: 1.375rem;
  border-block-start: 1px solid var(--rule);
}

.access-item h3 {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.35;
}

.footer-inner {
  padding-block: 1.25rem;
}

.footer-domain {
  color: var(--light-ink);
  font-size: 0.9375rem;
}

@media (width <= 62rem) {
  .access-item {
    grid-template-columns: 1fr;
  }
}

@media (width <= 48rem) {
  .hero-layout,
  .details {
    grid-template-columns: 1fr;
  }

  .hero-copy,
  .details-intro {
    padding-inline-end: 0;
  }

  .hero-copy {
    padding-block: 3rem 2.75rem;
  }

  .hero h1 {
    font-size: clamp(2.875rem, 9.1vw, 4.5rem);
  }

  .hero-figure {
    aspect-ratio: 1 / 1.04;
    max-block-size: 30rem;
    margin-block-end: var(--gutter);
  }

  .details {
    gap: 2rem;
  }
}

@media (width <= 29rem) {
  .masthead-inner {
    min-block-size: auto;
  }

  .wordmark {
    gap: 0.5rem;
  }

  .wordmark img {
    width: 2.5rem;
  }
}
</style>
