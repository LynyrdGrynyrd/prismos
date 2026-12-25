import { expect, test } from '@playwright/test';

/**
 * A copy on the home or office network is often opened as http://nas:3000. Browsers keep part of their
 * features from such a page (localhost is exempt, so no other test meets this): no crypto.randomUUID, no
 * Clipboard API, no service worker.
 */
test('a copy opened over plain http by a network name adds a project, scores it and imports a CSV', async ({ playwright, launchOptions, baseURL }) => {
  const { protocol, hostname, port } = new URL(baseURL ?? '');
  test.skip(protocol !== 'http:' || hostname !== 'localhost', 'needs the local server');
  const browser = await playwright.chromium.launch({ ...launchOptions, args: ['--host-resolver-rules=MAP nas.test localhost'] });
  try {
    const page = await browser.newPage({ baseURL: `http://nas.test:${port}` });
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    expect(await page.evaluate(() => [isSecureContext, 'randomUUID' in crypto])).toEqual([false, false]);

    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill('NAS project');
    await dialog.getByPlaceholder('Lead name').fill('Lee');
    await dialog.getByPlaceholder('Sponsor name').fill('Kim');
    await dialog.getByPlaceholder('Project summary and objectives').fill('Added by a network name.');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'NAS project' })).toBeVisible();

    await page.getByRole('link', { name: 'PRISM', exact: true }).click();
    // The first score starts the evaluation and its rater, each with an id.
    const criterion = page.getByRole('button', { name: /Weight \d+%/ }).first();
    if ((await criterion.getAttribute('aria-expanded')) === 'false') await criterion.click();
    const seven = page.getByRole('toolbar', { name: / score$/ }).first().getByRole('button', { name: 'Score 7 of 10' });
    await seven.click();
    await expect(seven).toHaveAttribute('aria-pressed', 'true');

    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Data Management' }).click();
    await page.getByTestId('update-csv-file-input').setInputFiles({ name: 'more.csv', mimeType: 'text/csv', buffer: Buffer.from('name\nFrom a spreadsheet') });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Add and update' }).click();
    await expect(page.getByText('more.csv: 1 project added')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});
