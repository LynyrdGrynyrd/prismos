import { test, expect, type Locator, type Page } from '@playwright/test';

// The gate meeting, start to finish: prepare the sheet, decide on one screen, hand out the page to sign.
const PROJECT = '/pipeline/proj-chem-recycled-pe';
const CHEM_PE = 'Chemically Recycled PE Film Grade';
const RATIONALE = 'Lab trials passed; the regulatory file waits for one migration test.';

/** How many pages the current page prints on. */
async function printedPages(page: Page, format: 'Letter' | 'A4') {
  const pdf = await page.pdf({ format });
  return (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
}

const answer = (dialog: Locator, criterion: string | RegExp, value: 'Yes' | 'No') =>
  dialog.getByRole('radiogroup', { name: criterion }).getByRole('radio', { name: value, exact: true }).click();

test.describe('Gate meeting', () => {
  let errors: string[];
  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before using its projects.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });
  test.afterEach(() => expect(errors).toEqual([]));

  test('the sheet, a Conditional Go with criteria and a condition, and the page to sign, again after a reload', async ({ page }) => {
    // The sheet for the coming gate says why its ECV is not today's.
    await page.goto(`${PROJECT}/one-pager`);
    await expect(page.getByText(/^Gate 4 Review · Development · /)).toBeVisible();
    await expect(page.getByText(/^\$[\d.]+M today\. \$[\d.]+M at Gate 4, once Development has succeeded/)).toBeVisible();
    expect(await printedPages(page, 'Letter')).toBe(1);

    // The meeting starts from the dashboard's list.
    await page.goto('/dashboard');
    await page.getByRole('button', { name: `Record decision for ${CHEM_PE}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await expect(dialog).toHaveAccessibleDescription(CHEM_PE);
    await dialog.getByRole('button', { name: 'All met' }).click();
    await answer(dialog, /^Regulatory file complete/, 'No');
    await dialog.getByRole('toolbar', { name: 'Margin target met' }).getByRole('button', { name: 'Score 6 of 10' }).click();
    await expect(dialog.getByRole('radio', { name: 'Go', exact: true })).toBeDisabled();
    await expect(dialog.getByText(/^Go needs every must-meet at Yes, and “Regulatory file complete/)).toBeVisible();

    await dialog.getByRole('radio', { name: 'Conditional Go' }).click();
    await dialog.getByLabel(/^Rationale/).fill(RATIONALE);
    // Gate 3 left a condition open, which this one carries on.
    await dialog.getByRole('button', { name: /^Restate: Plant trial/ }).click();
    await dialog.getByLabel(/^Due date/).fill('2027-02-28');
    await dialog.getByLabel(/^Next gate date/).fill('2027-08-01');
    await dialog.getByText('Attendees and Sign-Off').click();
    await dialog.getByLabel('Name', { exact: true }).fill('B. Gatekeeper');
    await dialog.getByLabel('Role', { exact: true }).fill('Sponsor');
    await expect(dialog.getByText(/^Required deliverables open: Validated prototype/)).toBeVisible();
    // Neither the condition nor the attendee was "added": both are typed in full, so both count.
    await dialog.getByRole('button', { name: 'Record Review' }).dblclick();
    await expect(page.getByText('Gate 4: Conditional Go. Now in Testing.')).toBeVisible();

    // The toast hands over the page to print.
    await page.getByRole('link', { name: 'Print', exact: true }).click();
    await expect(page).toHaveURL(/\/one-pager\?review=/);
    const check = async () => {
      await expect(page.getByText(/^Gate 4 Decision · /)).toBeVisible();
      const region = (name: string) => page.getByRole('region', { name });
      await expect(region('Numbers When Recorded')).toContainText(/ECV \(Gate 4\)\$[\d.]+M/);
      await expect(region('Gate 4 Criteria').getByRole('listitem').filter({ hasText: 'Regulatory file complete' })).toContainText('No');
      await expect(region('Gate 4 Criteria').getByRole('listitem').filter({ hasText: 'Margin target met' })).toContainText('6 of 10');
      await expect(region('Decision')).toContainText('Conditional Go');
      await expect(region('Decision')).toContainText(RATIONALE);
      await expect(region('Decision')).toContainText('Plant trial at flexible-packaging converter · Priya Natarajan · Due Feb 28, 2027');
      await expect(region('Decision')).toContainText('Aug 1, 2027');
      await expect(region('Attendees and Sign-Off').getByRole('row', { name: /B\. Gatekeeper\s*Sponsor/ })).toBeVisible();
      for (const format of ['Letter', 'A4'] as const) expect(await printedPages(page, format), format).toBe(1);
    };
    await check();
    await page.reload();
    await check();

    // One decision was recorded, and its history links to the same page.
    await page.goto(PROJECT);
    await expect(page.getByRole('link', { name: /^Print the Gate 4 review/ })).toHaveCount(1);
    await expect(page.getByRole('link', { name: /^Print the Gate 3 review/ })).toHaveCount(1);
    // The coming gate's sheet moved on.
    await page.getByRole('link', { name: 'One-pager' }).click();
    await expect(page.getByText(/^Gate 5 Review · Testing · /)).toBeVisible();
  });

  test('recording with errors brings the first one into view, whatever is on screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto(PROJECT);
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await dialog.getByRole('radio', { name: 'Conditional Go' }).click();
    await dialog.getByLabel(/^Condition/).fill('Migration test passed');
    await dialog.getByText('Meeting Minutes').scrollIntoViewIfNeeded();
    await dialog.getByRole('button', { name: 'Record Review' }).click();

    const yes = dialog.getByRole('radiogroup', { name: 'Customer lab trials passed' }).getByRole('radio', { name: 'Yes' });
    await expect(yes).toBeFocused();
    await expect(yes).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByText('Answer Yes or No to each must-meet')).toBeInViewport();

    await dialog.getByRole('button', { name: 'All met' }).click();
    await dialog.getByLabel(/^Rationale/).fill(RATIONALE);
    await dialog.getByRole('button', { name: 'Restate: Plant trial at flexible-packaging converter' }).click();
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    // Restating filled the condition and its owner; its new date is what is missing.
    await expect(dialog.getByLabel(/^Due date/)).toBeFocused();
    await expect(dialog.getByText('Set a due date')).toBeInViewport();
    await expect(dialog).toBeVisible();
  });

  test('a simple Go takes four clicks and two fields from the dashboard', async ({ page }) => {
    // Meets the Gate 3 condition, so a plain Go carries nothing open.
    await page.goto(PROJECT);
    await page.getByRole('list', { name: 'Flexible-packaging converter qualification stage' }).getByRole('button', { name: 'Plant Trial' }).click();
    await page.goto('/dashboard');

    let clicks = 0;
    const click = async (target: Locator) => {
      await target.click();
      clicks += 1;
    };
    await click(page.getByRole('button', { name: `Record decision for ${CHEM_PE}` }));
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await click(dialog.getByRole('button', { name: 'All met' }));
    await click(dialog.getByRole('radio', { name: 'Go', exact: true }));
    await dialog.getByLabel(/^Rationale/).fill(RATIONALE);
    await dialog.getByLabel(/^Next gate date/).fill('2027-08-01');
    await click(dialog.getByRole('button', { name: 'Record Review' }));
    await expect(page.getByText('Gate 4: Go. Now in Testing.')).toBeVisible();
    expect(clicks).toBe(4);
  });

  test('a 1080p projector shows the whole review at once', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    for (const target of [
      dialog.getByRole('region', { name: 'At Gate 5' }),
      dialog.getByRole('group', { name: 'Should meet' }),
      dialog.getByRole('radiogroup', { name: 'Gate decision' }),
      dialog.getByLabel(/^Rationale/),
      dialog.getByText('Attendees and Sign-Off'),
      dialog.getByRole('button', { name: 'Record Review' }),
    ]) {
      await expect(target).toBeInViewport({ ratio: 1 });
    }
  });

  test('criteria changed in Settings are the ones the next review and its sheet ask', async ({ page }) => {
    const openCriteria = async () => {
      await page.goto('/settings');
      await page.getByRole('tab', { name: 'Gate Criteria' }).click();
    };
    await openCriteria();
    const mustMeet = page.getByRole('textbox', { name: 'Gate 5: Must meet, one per line' });
    await mustMeet.fill('Customer spec approval\nInsurance in place');
    await page.getByRole('textbox', { name: 'Gate 5: Should meet, one per line' }).fill('Team in place\nFill rate ≥ 95%');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Gate criteria saved')).toBeVisible();

    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    await expect(page.getByRole('region', { name: 'Gate 5 Criteria' })).toContainText('Insurance in place');
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    await expect(page.getByRole('dialog').getByRole('group', { name: 'Must meet' }).getByRole('radiogroup')).toHaveCount(2);
    // A threshold is a fact, answered Yes or No; the rest are scored.
    const should = page.getByRole('dialog').getByRole('group', { name: 'Should meet' });
    await expect(should.getByRole('radiogroup', { name: 'Fill rate ≥ 95%' }).getByRole('radio')).toHaveText(['Yes', 'No']);
    await expect(should.getByRole('toolbar', { name: 'Team in place' })).toBeVisible();
    await page.keyboard.press('Escape');

    await openCriteria();
    await expect(mustMeet).toHaveValue('Customer spec approval\nInsurance in place');
    await page.getByRole('button', { name: 'Reset Gate 5 to the defaults' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Gate criteria saved')).toBeVisible();
    await page.reload();
    await page.getByRole('tab', { name: 'Gate Criteria' }).click();
    await expect(mustMeet).toHaveValue(/^Beta testing complete\n/);
  });

  test('a second tab with the same review open records nothing once the first has decided', async ({ page, context }) => {
    const antimicrobial = '/pipeline/proj-antimicrobial-mb';
    const fillIn = async (tab: Page) => {
      await tab.goto(antimicrobial);
      await tab.getByRole('button', { name: 'Record the Gate 4 decision' }).click();
      const dialog = tab.getByRole('dialog', { name: 'Gate 4 Review' });
      await dialog.getByRole('button', { name: 'All met' }).click();
      await dialog.getByRole('radio', { name: 'Go', exact: true }).click();
      await dialog.getByLabel(/^Rationale/).fill(RATIONALE);
      await dialog.getByLabel(/^Next gate date/).fill('2027-08-01');
      return dialog;
    };
    const second = await context.newPage();
    const mine = await fillIn(page);
    const theirs = await fillIn(second);

    await mine.getByRole('button', { name: 'Record Review' }).click();
    await expect(mine).toBeHidden();

    await expect(theirs.getByRole('alert')).toHaveText('Gate 4 was decided while this form was open: Go. This review cannot be recorded.');
    await expect(theirs.getByRole('button', { name: 'Record Review' })).toBeDisabled();
    await expect(theirs.getByLabel(/^Rationale/)).toHaveValue(RATIONALE);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Summary' })).toContainText('Testing');
  });
});
