import { test, expect } from '@playwright/test';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { startMcpServer } from './mcp-client';

interface Projects {
  projects: { name: string; stageLabel: string; ecv: number | null; productivityIndex: number | null; rank: number | null; prismScore: number | null; psPrismEstimate: string | null }[];
}

// An agent that reads an export must tell its user the numbers the app shows.
test('the MCP server answers from an export with the numbers the Pipeline shows', async ({ page }, testInfo) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByTestId('export-json-btn').click();
  const download = await downloading;
  // The folder, not the file: the server takes the newest export in it.
  await download.saveAs(testInfo.outputPath('exports', download.suggestedFilename()));

  const agent = await startMcpServer(testInfo.outputPath('exports'));
  try {
    expect(await agent.tools()).toEqual(['portfolio_summary', 'list_projects', 'get_project', 'list_risks', 'list_gate_reviews', 'get_scoring_prompt']);
    const { projects } = await agent.call<Projects>('list_projects');
    expect(projects.length).toBeGreaterThan(5);

    await page.goto('/pipeline?status=all');
    const rows = page.getByRole('table').getByRole('row').filter({ has: page.getByRole('link') });
    await expect(rows).toHaveCount(projects.length);
    for (const project of projects) {
      const cells = rows.filter({ has: page.getByRole('link', { name: project.name, exact: true }) }).getByRole('cell');
      await expect(cells.nth(1), project.name).toHaveText(project.stageLabel);
      if (project.prismScore !== null) await expect(cells.nth(5), project.name).toHaveText(project.prismScore.toFixed(1));
      await expect(cells.nth(6), project.name).toHaveText(project.psPrismEstimate ?? '—');
      await expect(cells.nth(7), project.name).toContainText(project.ecv === null ? '—' : formatCurrencyShort(project.ecv));
      await expect(cells.nth(8), project.name).toContainText(project.productivityIndex?.toFixed(2) ?? (project.rank === null ? '—' : 'Fully paid'));
    }

    const { prompt } = await agent.call<{ prompt: string }>('get_scoring_prompt', { project: projects.find(({ prismScore }) => prismScore !== null)!.name });
    expect(prompt).toContain('SCORING INSTRUCTIONS');
    expect(await agent.call<string>('get_project', { project: 'No such project' })).toContain('No project is called “No such project”');
  } finally {
    agent.stop();
  }
});
