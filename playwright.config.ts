import { defineConfig, devices } from '@playwright/test';

// Set to a running deployment's URL to test it instead of a local build (docs/showcase/deploy-checklist.md).
const deployed = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: deployed ?? 'http://localhost:3015',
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
  ...(deployed
    ? {}
    : {
        webServer: {
          command: 'npm run build && PORT=3015 npm start',
          url: 'http://localhost:3015',
          reuseExistingServer: !process.env.CI,
          timeout: 300_000,
        },
      }),
});
