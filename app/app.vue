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
        <img src="/images/author-mark-white.svg" alt="" width="52" height="27">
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
          <h1 id="page-title">Jaka była rola&nbsp;AI w&nbsp;tej pracy?</h1>
          <p>
            Znak Autora to serwis, w którym twórcy mogą zadeklarować,
            czy i do czego użyli&nbsp;AI przy tworzeniu pracy.
          </p>
        </div>

        <figure class="print-label">
          <img
            src="/images/author-mark-qr.svg"
            alt="Kod QR do znakautora.pl z hasłem „Za tym dziełem stoi człowiek”"
            width="888"
            height="953"
          >
          <figcaption>Przykład oznaczenia pracy</figcaption>
        </figure>
      </div>

      <img
        class="hero-photo"
        src="/images/bookbinding-workshop.webp"
        alt="Dłonie introligatora przy otwartej książce na drewnianym stole"
        width="1120"
        height="1400"
        fetchpriority="high"
      >
    </section>

    <section class="page-width details" aria-labelledby="details-title">
      <div class="details-intro">
        <h2 id="details-title">Informacja od&nbsp;twórcy</h2>
        <p>
          Wpis pokazuje, kto złożył deklarację, której pracy dotyczy i&nbsp;jaką rolę odegrała AI.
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
          <p>Rejestr zawiera wszystkie opublikowane&nbsp;deklaracje.</p>
        </div>
      </div>
    </section>

    <section id="o-inicjatywie" class="initiative" aria-labelledby="initiative-title">
      <div class="page-width initiative-inner">
        <div>
          <h2 id="initiative-title">Twórczość w&nbsp;czasach AI</h2>
          <p class="initiative-lead">
            Znak Autora to polska inicjatywa, która wspiera ludzką twórczość,
            autentyczność i&nbsp;przejrzystość w&nbsp;świecie, w&nbsp;którym rośnie znaczenie
            sztucznej&nbsp;inteligencji.
          </p>
        </div>

        <div class="initiative-values">
          <div>
            <h3>Uznanie dla pracy twórcy</h3>
            <p>
              Projekt powstał, by docenić pomysłowość, umiejętności, czas i&nbsp;zaangażowanie,
              które człowiek wnosi do dzieła. Oznaczenie ZA pomaga twórcom opowiedzieć
              odbiorcom, jak powstała ich praca.
            </p>
          </div>

          <div>
            <h3>Odpowiedzialność i zaufanie</h3>
            <p>
              Twórca osobiście odpowiada za swoją deklarację. AI może być częścią warsztatu,
              a&nbsp;jasna informacja o&nbsp;jej roli pomaga świadomie odbierać prace i&nbsp;budować
              zaufanie między twórcą a&nbsp;odbiorcą.
            </p>
          </div>
        </div>

        <div class="initiative-examples">
          <h3>Gdzie może pojawić się znak</h3>
          <ul role="list">
            <li>Książki</li>
            <li>Fotografie</li>
            <li>Ilustracje</li>
            <li>Artykuły</li>
            <li>Filmy</li>
            <li>Rękodzieło</li>
            <li>Projekty graficzne</li>
            <li>Oprogramowanie</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="ai-w-warsztacie" class="page-width technology" aria-labelledby="technology-title">
      <h2 id="technology-title">AI w&nbsp;warsztacie twórcy</h2>
      <p class="technology-lead">
        Znak Autora jest otwarty na różne sposoby tworzenia, także z&nbsp;użyciem&nbsp;AI.
        Zachęca do świadomego korzystania z&nbsp;technologii i&nbsp;do jasnego mówienia o&nbsp;jej roli.
      </p>
      <p>
        AI może pomóc zebrać pomysły, poprawić tekst lub przygotować fragment ilustracji.
        W&nbsp;deklaracji twórca może wskazać, na którym etapie sięgnął po narzędzie
        i&nbsp;do czego mu posłużyło.
      </p>
      <p>
        Taki opis pomaga odbiorcy zrozumieć zarówno wkład technologii, jak i&nbsp;decyzje
        człowieka stojącego za dziełem.
      </p>
    </section>

    <section id="rejestr-deklaracji" class="registry" aria-labelledby="registry-title">
      <div class="page-width registry-inner">
        <h2 id="registry-title">Publiczny rejestr <span>deklaracji</span></h2>
        <p class="registry-lead">
          W jednym miejscu możesz poznać prace ze&nbsp;Znakiem Autora i&nbsp;przeczytać deklaracje ich twórców.
        </p>

        <div class="registry-perspectives">
          <div>
            <h3>Odkrywasz prace</h3>
            <p>
              Jeśli szukasz autentycznych prac stworzonych przez człowieka, możesz zacząć od deklaracji.
              Z&nbsp;wpisu dowiadujesz się, kto stoi za dziełem oraz czy i&nbsp;do czego użył AI podczas pracy.
            </p>
          </div>

          <div>
            <h3>Pokazujesz swoją pracę</h3>
            <p>
              Kod QR przy dziele prowadzi do deklaracji. W&nbsp;rejestrze na ten sam wpis trafiają osoby,
              które dopiero odkrywają Twoją twórczość. To dodatkowa okazja do pokazania oznaczonej pracy.
            </p>
          </div>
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
  --masthead-height: 5.5rem;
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

.masthead {
  position: absolute;
  z-index: 1;
  inset-block-start: 0;
  inset-inline: 0;
  border-block-end: 1px solid rgb(242 245 239 / 24%);
  color: var(--paper);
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
  min-block-size: var(--masthead-height);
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
  color: var(--light-ink);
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

.hero {
  position: relative;
  isolation: isolate;
}

.hero::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    linear-gradient(90deg, rgb(13 23 19 / 86%) 0%, rgb(13 23 19 / 65%) 44%, rgb(13 23 19 / 12%) 100%),
    linear-gradient(180deg, rgb(13 23 19 / 75%) 0%, rgb(13 23 19 / 4%) 31%, rgb(13 23 19 / 22%) 57%, rgb(13 23 19 / 82%) 100%);
  content: '';
}

.hero-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: clamp(1.5rem, 4vw, 4.5rem);
  min-block-size: clamp(40rem, 55vw, 53rem);
  padding-block: calc(var(--masthead-height) + 3rem) clamp(2.5rem, 5vw, 5rem);
}

.hero-copy {
  padding-block-end: clamp(2.5rem, 6vw, 6rem);
}

.hero h1,
.details h2,
.initiative h2,
.technology h2,
.registry h2,
.registry h3 {
  margin: 0;
  font-family: var(--display-font);
  font-weight: 400;
  letter-spacing: -0.035em;
}

.hero h1 {
  font-size: clamp(2.875rem, 5.65vw, 5.5rem);
  line-height: 1.01;
}

.hero-copy p {
  max-inline-size: 62ch;
  margin: 1.5rem 0 0;
  color: var(--light-ink);
  font-size: clamp(1.0625rem, 1.45vw, 1.25rem);
  line-height: 1.55;
  text-wrap: pretty;
}

.hero-photo {
  position: absolute;
  z-index: -2;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 36%;
}

.print-label {
  justify-self: end;
  width: clamp(8.5rem, 12vw, 11rem);
  max-inline-size: 100%;
  margin: 0;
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

.print-label figcaption {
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

.initiative {
  background: var(--label-paper);
}

.initiative-inner {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: clamp(2rem, 4vw, 3.75rem) clamp(2rem, 7vw, 7rem);
  padding-block: clamp(3.5rem, 7vw, 7rem);
}

.initiative h2 {
  max-inline-size: 13ch;
  font-size: clamp(2.75rem, 5.85vw, 5.5rem);
  line-height: 1.04;
  text-wrap: balance;
}

.initiative h3 {
  margin: 0;
  font-size: clamp(1.125rem, 1.6vw, 1.375rem);
  line-height: 1.3;
}

.initiative p {
  max-inline-size: 60ch;
  margin: 0.6rem 0 0;
  color: var(--tinted-ink);
  text-wrap: pretty;
}

.initiative .initiative-lead {
  max-inline-size: 39ch;
  margin-block-start: 1.375rem;
  font-size: clamp(1.0625rem, 1.5vw, 1.25rem);
  line-height: 1.55;
}

.initiative-values {
  display: grid;
  align-content: center;
  gap: clamp(1.5rem, 3vw, 2.5rem);
}

.initiative-examples {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 1rem 2rem;
  padding-block-start: 1.5rem;
  border-block-start: 1px solid var(--rule);
}

.initiative-examples ul {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem 1.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--tinted-ink);
}

.technology {
  max-inline-size: 45rem;
  padding-block: clamp(3.5rem, 7vw, 7rem);
}

.technology h2 {
  font-size: clamp(2.25rem, 5vw, 4.25rem);
  line-height: 1.08;
  text-wrap: balance;
}

.technology p {
  max-inline-size: 65ch;
  margin: 1rem 0 0;
  color: var(--tinted-ink);
  font-size: 1.0625rem;
  text-wrap: pretty;
}

.technology .technology-lead {
  margin-block-start: 1.5rem;
  color: var(--ink);
  font-size: clamp(1.125rem, 2vw, 1.375rem);
  line-height: 1.5;
}

.registry {
  background: var(--brand-green);
  color: var(--paper);
}

.registry-inner {
  padding-block: clamp(3.5rem, 7vw, 7rem);
}

.registry h2 {
  font-size: clamp(2.75rem, 7.3vw, 6rem);
  line-height: 1.01;
  text-wrap: balance;
}

.registry h2 span {
  color: var(--label-paper);
}

.registry h3 {
  font-size: clamp(1.625rem, 2.8vw, 2.625rem);
  line-height: 1.12;
}

.registry p {
  max-inline-size: 60ch;
  margin: 0.625rem 0 0;
  color: var(--light-ink);
  font-size: 1.0625rem;
  text-wrap: pretty;
}

.registry .registry-lead {
  max-inline-size: 48ch;
  margin-block-start: 1.5rem;
  color: var(--paper);
  font-size: clamp(1.125rem, 2.1vw, 1.625rem);
  line-height: 1.55;
}

.registry-perspectives {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(2rem, 5vw, 5rem);
  margin-block-start: clamp(2.5rem, 5vw, 4.5rem);
  padding-block-start: clamp(1.5rem, 3vw, 2.5rem);
  border-block-start: 1px solid color-mix(in srgb, var(--light-ink) 40%, transparent);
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

  .initiative-examples ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 48rem) {
  .hero-layout,
  .details,
  .initiative-inner,
  .initiative-examples,
  .registry-perspectives {
    grid-template-columns: 1fr;
  }

  .details-intro {
    padding-inline-end: 0;
  }

  .hero-layout {
    align-content: end;
    min-block-size: clamp(42rem, 100svh, 52rem);
  }

  .hero::before {
    background:
      linear-gradient(90deg, rgb(13 23 19 / 42%), rgb(13 23 19 / 10%)),
      linear-gradient(180deg, rgb(13 23 19 / 80%) 0%, rgb(13 23 19 / 16%) 30%, rgb(13 23 19 / 68%) 52%, rgb(13 23 19 / 90%) 100%);
  }

  .hero-copy {
    padding-block-end: 0;
  }

  .hero h1 {
    font-size: clamp(2.625rem, 8vw, 4rem);
    text-wrap: balance;
  }

  .hero-photo {
    object-position: 56% center;
  }

  .details {
    gap: 2rem;
  }
}

@media (width <= 36rem) {
  :root {
    --masthead-height: 7rem;
  }

  .masthead-inner {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
  }
}

@media (width <= 29rem) {
  .wordmark {
    gap: 0.5rem;
  }

  .wordmark img {
    width: 2.5rem;
  }
}
</style>
