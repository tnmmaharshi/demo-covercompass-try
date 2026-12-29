import { defineConfig, devices } from '@playwright/test'

const WEBSITE_URL = 'http://127.0.0.1:4174'
const BASE_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: 'website.spec.js',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'website',
      testMatch: 'website.spec.js',
      use: { ...devices['Desktop Chrome'], baseURL: WEBSITE_URL },
    },
  ],
  webServer: [
    {
      command: 'npx vite preview website --outDir . --host 127.0.0.1 --port 4174',
      url: WEBSITE_URL,
      reuseExistingServer: !process.env.CI,
    },
    ...(process.env.PREVIEW_URL
      ? []
      : [
          {
            command: 'npm run preview -- --host 127.0.0.1 --port 4173',
            url: 'http://127.0.0.1:4173',
            reuseExistingServer: !process.env.CI,
          },
        ]),
  ],
})
