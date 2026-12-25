import { defineConfig, devices } from '@playwright/test';

// Set to a running deployment's URL to test it instead of a local build (docs/showcase/deploy-checklist.md).
const deployed = process.env.PLAYWRIGHT_BASE_URL;
// A Chromium that doesn't match this Playwright version, such as one an agent's container ships.
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: deployed ?? 'http://localhost:3015',
    // CI keeps what a failed test did, and uploads it; recording costs too much for every local run.
    trace: process.env.CI ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
    // A service worker's requests bypass page.route; only the offline spec wants it.
    serviceWorkers: 'block',
    // Give the app time to seed localStorage on first load
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}) },
    },
  ],
  // Tests run against a production build: dev mode renders differently and
  // hid a CSP bug that blanked every page in production.
  ...(deployed
    ? {}
    : {
        webServer: {
          command: 'npm run build && npm start',
          // As in Next's Playwright guide for standalone output: the server binds to HOSTNAME, which
          // containers set to their own name.
          env: { HOSTNAME: 'localhost', PORT: '3015' },
          url: 'http://localhost:3015',
          reuseExistingServer: !process.env.CI,
          timeout: 300_000,
        },
      }),
});
