import { defineConfig, devices } from '@playwright/test'

const mode = process.env.ZNAK_AUTORA_TEST_MODE ?? 'live'
const live = mode === 'live'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: mode === 'demo' ? '**/demo.spec.ts' : mode === 'outage' ? '**/outage.spec.ts' : '**/deklaracje.spec.ts',
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://127.0.0.1:3157',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } } },
  ],
  webServer: [
    ...(live ? [{
      command: 'node --experimental-strip-types tests/support/supabase-fixture.ts',
      url: 'http://127.0.0.1:3156/health',
      timeout: 60_000,
    }] : []),
    {
      command: 'corepack pnpm dev --port 3157 --dotenv tests/support/local.env',
      url: 'http://127.0.0.1:3157',
      env: {
        NUXT_PUBLIC_SUPABASE_URL: live ? 'http://127.0.0.1:3156' : '',
        NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: live ? 'test-publishable-key' : '',
        NUXT_SUPABASE_SECRET_KEY: live ? 'test-server-key' : '',
        NUXT_PUBLIC_REGISTRY_LIVE: String(mode !== 'demo'),
        NUXT_PUBLIC_SITE_URL: live ? 'https://znakautora.pl' : '',
      },
      timeout: 120_000,
    },
  ],
})
