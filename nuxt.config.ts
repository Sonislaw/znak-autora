export default defineNuxtConfig({
  compatibilityDate: '2026-12-12',
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  telemetry: false,
  devtools: { enabled: false },
  fonts: { providers: { google: false, googleicons: false, bunny: false } },
  runtimeConfig: {
    supabaseSecretKey: '',
    reportRateLimitSecret: '',
  },
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        name: 'znak-autora',
        observability: { enabled: true },
      },
    },
  },
  routeRules: {
    '/utworz': { headers: { 'cache-control': 'private, no-store' } },
    '/moje-deklaracje': { headers: { 'cache-control': 'private, no-store' } },
    '/moderacja': { headers: { 'cache-control': 'private, no-store' } },
    '/api/**': { headers: { 'cache-control': 'private, no-store' } },
    '/d/**': { headers: { 'cache-control': 'no-store' } },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'pl' },
      title: 'Znak Autora',
      meta: [{
        name: 'description',
        content: 'Pokaż, jak powstała Twoja praca. Określ zakres deklaracji i opisz, czy korzystasz z AI.',
      }],
      link: [
        { rel: 'icon', href: '/znak-autora.svg?v=2', type: 'image/svg+xml', sizes: 'any' },
        { rel: 'icon', href: '/znak-autora-bialy.svg', type: 'image/svg+xml', sizes: 'any', media: '(prefers-color-scheme: dark)' },
      ],
    },
  },
  typescript: { strict: true },
})
