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
  webServer: {
    command: 'npm run dev -- --port 3015',
    url: 'http://localhost:3015',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
