import { test, expect } from '@playwright/test';

// The page title is in the server HTML, so it paints before the store loads.
const TITLES: [string, string][] = [
  ['/dashboard', 'Portfolio Dashboard'],
  ['/pipeline', 'Pipeline'],
  ['/ideas', 'Ideas Pipeline'],
  ['/portfolio', 'Portfolio'],
  ['/scenarios', 'Scenario Sandbox'],
  ['/settings', 'Settings'],
];

for (const [route, title] of TITLES) {
  test(`${route} sends its h1 in the first HTML`, async ({ request }) => {
    const html = await (await request.get(route)).text();

    expect([...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((m) => m[1]?.trim())).toEqual([title]);
  });
}
