import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The main user jobs, the tests tagged @engines, in Firefox and in WebKit, the engine Safari is built on:
 * `npm run test:e2e:engines`. A config of its own, so every other Playwright command stays Chromium alone.
 */
export default defineConfig({
  ...base,
  grep: /@engines/,
  // Both engines are slower than Chromium on a CI machine.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { ...base.use, actionTimeout: 20_000 },
  projects: [
    // Without the permission Firefox asks whether the site may keep its data, over the page, on the first visit.
    { name: 'firefox', use: { ...devices['Desktop Firefox'], permissions: ['persistent-storage'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
