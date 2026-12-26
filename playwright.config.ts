import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3985'

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    { command: 'node tests/support/rpc.mjs', url: 'http://127.0.0.1:3976/ready' },
    {
      command: [
        'corepack pnpm preview:worker --local --ip 127.0.0.1 --port 3985',
        '--var NUXT_PUBLIC_SITE_URL:http://127.0.0.1:3985',
        '--var NUXT_PUBLIC_SUPABASE_URL:http://127.0.0.1:3976',
        '--var NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:local-read',
        '--var NUXT_SUPABASE_SECRET_KEY:local-write',
        '--var NUXT_REGISTRY_LINK_SECRET:local-test-key-used-only-for-the-mock-mailbox',
      ].join(' '),
      url: baseURL,
      env: { WRANGLER_HIDE_BANNER: 'true', WRANGLER_SEND_METRICS: 'false' },
    },
  ],
})
