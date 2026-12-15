export default defineNuxtConfig({
  compatibilityDate: '2026-12-12',
  modules: ['@nuxt/ui'],
  telemetry: false,
  devtools: { enabled: false },
  fonts: { providers: { google: false, googleicons: false, bunny: false } },
  runtimeConfig: {
    supabaseSecretKey: '',
    public: {
      supabaseUrl: '',
      supabasePublishableKey: '',
    },
  },
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: { name: 'znak-autora' },
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
    },
  },
  typescript: { strict: true },
})
