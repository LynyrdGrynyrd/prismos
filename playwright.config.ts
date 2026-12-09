import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3015',
    trace: 'on-first-retry',
    // Give the app time to seed localStorage on first load
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Tests run against a production build: dev mode renders differently and
  // hid a CSP bug that blanked every page in production.
  webServer: {
    command: 'npm run build && npx next start --port 3015',
    url: 'http://localhost:3015',
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
