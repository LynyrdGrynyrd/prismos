// Retakes the landing page's picture, public/landing.webp, from a running production build:
//   node scripts/landing-picture.mjs http://localhost:3000
// Run it when the dashboard changes. Chromium comes from PLAYWRIGHT_CHROMIUM_PATH, else Playwright's own.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:3000';
const size = { width: 1200, height: 840 };
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const context = await browser.newContext({ viewport: size, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: 'light' });
const page = await context.newPage();
await page.goto(`${base}/dashboard`, { waitUntil: 'networkidle' });
// The strip about sample data is for a visitor inside the app.
await page.getByRole('button', { name: 'Dismiss' }).click();
await page.mouse.move(0, size.height - 1);
const png = (await page.screenshot()).toString('base64');

// Chromium writes the WebP, so no image library is needed; a blank page has no CSP in the way.
const canvas = await context.newPage();
const webp = await canvas.evaluate(async ([data, { width, height }]) => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const el = Object.assign(document.createElement('canvas'), { width, height });
  el.getContext('2d')?.drawImage(image, 0, 0);
  return el.toDataURL('image/webp', 0.85).split(',')[1] ?? '';
}, [png, size]);
writeFileSync(new URL('../public/landing.webp', import.meta.url), Buffer.from(webp, 'base64'));
await browser.close();
