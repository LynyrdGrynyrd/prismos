import { test, expect } from '@playwright/test';

const HFFR = 'Halogen-Free Flame-Retardant PA6';
const CHEM_PE = 'Chemically Recycled PE Film Grade';

test.describe('Gate decisions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before using its projects.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });

  test('a Kill at Gate 5 kills HFFR, in its page and the pipeline, after a reload', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Kill' }).click();
    await dialog.getByRole('radio', { name: 'Technical', exact: true }).click();
    await dialog.getByLabel(/Rationale/).fill('Glow-wire retest failed; the customer moved to a PBT grade.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Kill. Project killed.')).toBeVisible();

    const main = page.getByRole('main');
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'New Review' })).toHaveCount(0);

    await page.reload();
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    await expect(main.getByText('Kill: technical', { exact: true })).toBeVisible();
    await expect(main.getByText(/Glow-wire retest failed/)).toBeVisible();

    // Out of the pipeline's first view, and one click away.
    await page.goto('/pipeline');
    const row = page.getByRole('row').filter({ hasText: HFFR });
    await expect(page.getByRole('row').nth(1)).toBeVisible();
    await expect(row).toHaveCount(0);
    await page.getByRole('button', { name: /^Show \d+ killed or completed$/ }).click();
    await expect(row.getByText('Killed', { exact: true }).filter({ visible: true })).toBeVisible();
  });

  test('a project licensed out at Gate 5 says so after a reload, and is no late kill', async ({ page }) => {
    const lateKills = page.getByText('0 of 6 projects that reached it');
    await page.goto('/portfolio');
    await expect(lateKills).toBeVisible();

    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Kill' }).click();
    await dialog.getByLabel(/Rationale/).fill('A compounder buys the grade for a yearly fee.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(dialog.getByText('Choose a reason')).toBeVisible();
    await expect(dialog.getByRole('radio', { name: 'Technical', exact: true })).toBeFocused();
    await dialog.getByRole('radio', { name: 'Licensed out' }).click();
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Kill. Project licensed out.')).toBeVisible();

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Licensed out', { exact: true })).toBeVisible();
    await expect(main.getByText('Kill: licensed out', { exact: true })).toBeVisible();

    await page.goto('/portfolio');
    await expect(lateKills).toBeVisible();
  });

  // The form reports a draft as it changes. Escape pressed right after typing, before a
  // passive effect could report it, closed the review without asking.
  test('Escape right after typing asks before the draft goes; right after clearing, it does not', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    for (const [section, field] of [['Attendees and Sign-Off', /^Name$/], ['Deliverables', /Custom deliverable label/], [null, /Rationale/]] as const) {
      await page.getByRole('button', { name: 'New Review' }).click();
      const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
      if (section) await dialog.getByText(section, { exact: true }).click();
      await dialog.getByLabel(field).fill('A');
      await page.keyboard.press('Escape');
      const confirm = page.getByRole('alertdialog', { name: 'Close this gate review?' });
      await expect(confirm).toBeVisible();
      await confirm.getByRole('button', { name: 'Keep editing' }).click();
      await dialog.getByLabel(field).fill('');
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(confirm).toHaveCount(0);
    }
  });

  // A double-click on Add attendee added the row above the inputs, which pushed the button down,
  // and the second click landed on the new row's Remove button.
  test('a double-click on Add attendee keeps the one attendee it adds', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByText('Attendees and Sign-Off').click();
    await dialog.getByLabel('Name', { exact: true }).fill('B. Gatekeeper');
    await dialog.getByLabel('Role', { exact: true }).fill('Sponsor');
    await dialog.getByRole('button', { name: 'Add attendee' }).dblclick();
    await expect(dialog.getByRole('list', { name: 'Gate review attendees' }).getByRole('listitem')).toHaveCount(1);
  });

  test('a Recycle sends HFFR back to development and stays in its review history', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Recycle' }).click();
    await dialog.getByRole('combobox', { name: 'Return to stage' }).click();
    await page.getByRole('option', { name: 'Development' }).click();
    await dialog.getByLabel(/Rationale/).fill('Plant trial showed weld-line cracking; rework the formulation.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Recycle. Back to Development.')).toBeVisible();

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Development', { exact: true }).first()).toBeVisible();
    await expect(main.getByText(/weld-line cracking/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'New Review' })).toBeEnabled();
  });

  test('a Hold recorded at Gate 5 is ticked on the one-pager, with its date', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Hold' }).click();
    await dialog.getByLabel(/Rationale/).fill('Wait for the customer audit.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    await page.reload();
    const decision = page.getByRole('heading', { name: 'Decision' }).locator('..');
    await expect(decision.getByRole('listitem').filter({ hasText: /^Hold · Recorded [A-Z][a-z]{2} \d{1,2}, \d{4}$/ })).toHaveCount(1);
    await expect(decision.getByRole('listitem').filter({ hasText: 'Recorded' })).toHaveCount(1);
  });

  test('supply and vulnerability answers at Gate 4 reach the one-pager', async ({ page }) => {
    await page.goto('/pipeline/proj-chem-recycled-pe');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await dialog.getByText('Supply and Vulnerability').click();
    const supply = dialog.getByRole('group', { name: 'Supply and Vulnerability' });
    await supply.getByRole('radiogroup', { name: 'Material availability' }).getByRole('radio', { name: 'Yes' }).click();
    await supply.getByRole('radiogroup', { name: 'Regional sourcing' }).getByRole('radio', { name: 'No', exact: true }).click();
    await supply.getByLabel('Regional sourcing note').fill('Pyrolysis oil from one EU plant');
    await dialog.getByRole('radio', { name: 'Hold' }).click();
    await dialog.getByLabel(/Rationale/).fill('Hold until a second oil source is qualified.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/pipeline/proj-chem-recycled-pe/one-pager');
    await page.reload();
    const section = page.getByRole('heading', { name: 'Supply and Vulnerability' }).locator('..');
    await expect(section.getByRole('definition')).toHaveText(['Regional sourcing (Pyrolysis oil from one EU plant)', 'Material availability']);
  });

  test('eco-design answers and the LCA status at Gate 4 reach the one-pager', async ({ page }) => {
    await page.goto('/pipeline/proj-chem-recycled-pe');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await dialog.getByText('Eco-design', { exact: true }).click();
    const eco = dialog.getByRole('group', { name: 'Eco-design' });
    await eco.getByRole('radiogroup', { name: 'Life cycle assessment done' }).getByRole('radio', { name: 'Yes' }).click();
    await eco.getByRole('radiogroup', { name: 'Lower-impact materials chosen' }).getByRole('radio', { name: 'No', exact: true }).click();
    await eco.getByLabel('Lower-impact materials chosen note').fill('Recycled grade fails the seal test');
    await eco.getByRole('combobox', { name: 'LCA status' }).click();
    await page.getByRole('option', { name: 'Full', exact: true }).click();
    await dialog.getByRole('radio', { name: 'Hold' }).click();
    await dialog.getByLabel(/Rationale/).fill('Hold until the recycled grade passes the seal test.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/pipeline/proj-chem-recycled-pe/one-pager');
    await page.reload();
    const section = page.getByRole('heading', { name: 'Eco-design' }).locator('..');
    await expect(section.getByRole('definition')).toHaveText(['Lower-impact materials chosen (Recycled grade fails the seal test)', 'Life cycle assessment done']);
    await expect(page.getByText('LCA status', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('Full');
  });

  test("chemically recycled PE's Gate 3 condition stays overdue until the converter reaches plant trial", async ({ page }) => {
    await page.goto('/pipeline');
    const row = page.getByRole('row').filter({ hasText: CHEM_PE });
    await expect(row.getByText('1 condition overdue')).toBeVisible();

    await page.goto('/pipeline/proj-chem-recycled-pe');
    const conditions = page.getByRole('main').getByRole('list', { name: 'Conditions' });
    await expect(conditions).toContainText('Overdue');
    await expect(conditions).toContainText('Met when Flexible-packaging converter reaches Plant Trial');
    await expect(conditions.getByRole('button', { name: /^Mark met/ })).toHaveCount(0);

    const stages = page.getByRole('list', { name: 'Flexible-packaging converter qualification stage' });
    await stages.getByRole('button', { name: 'Plant Trial' }).click();
    await expect(conditions.getByText('Met', { exact: true })).toBeVisible();

    await page.reload();
    await expect(conditions.getByText('Met', { exact: true })).toBeVisible();
    await page.goto('/pipeline');
    await expect(row).toBeVisible();
    await expect(row.getByText(/condition/)).toHaveCount(0);
  });

  test('undoing a Go returns HFFR to testing at Gate 4, after a reload', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    // Meets HFFR's Gate 4 condition, so a plain Go at Gate 5 carries nothing open.
    const stages = page.getByRole('list', { name: 'Tier 1 battery-pack supplier qualification stage' });
    await stages.getByRole('button', { name: 'Spec Approval' }).click();
    await expect(stages.locator('[aria-current="step"]')).toHaveText('Spec Approval');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('button', { name: 'All met' }).click();
    await dialog.getByRole('radio', { name: 'Go', exact: true }).click();
    await dialog.getByLabel(/Rationale/).fill('Recorded against the wrong project.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Go. Now in Launch.')).toBeVisible();

    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Undo decision' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Undo the Gate 5 Go?' });
    await expect(confirm).toContainText('returns the project to Testing at Gate 4.');
    await confirm.getByRole('button', { name: 'Undo decision' }).click();
    await expect(page.getByText('Gate 5 Go undone.')).toBeVisible();

    await page.reload();
    await expect(main.getByText('Testing', { exact: true }).first()).toBeVisible();
    await expect(main.getByText(/Recorded against the wrong project/)).toHaveCount(0);
    // The seeded Gate 4 review is now the latest, and it kept no state to return to.
    await expect(main.getByRole('button', { name: 'Undo decision' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'New Review' })).toBeEnabled();
  });
});
