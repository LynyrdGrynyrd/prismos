import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model';
import { StrategicBucketsChart } from '@/modules/strategy/ui/StrategicBucketsChart';
import { EndMarketEcvChart } from '../EndMarketEcvChart';
import { InnovationTypePieChart } from '../InnovationTypePieChart';
import { NewnessRiskMatrix } from '../NewnessRiskMatrix';
import { PortfolioBubbleChart } from '../PortfolioBubbleChart';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { PortfolioKpiCards } from '../PortfolioKpiCards';
import { PrismDashboard } from '../PrismDashboard';
import { ProductRoadmapTimeline } from '../ProductRoadmapTimeline';
import { PrismStageFunnelChart } from '../PrismStageFunnelChart';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';

/** docs/specs/strategy.md, S-12: the product charts leave AI-adoption projects out and say so. */
const NOTE = 'Excludes 1 AI-adoption project.';

const product = makeProject({
  id: 'p1',
  name: 'Robo-Picker',
  innovationType: 'incremental',
  technologyNewness: 'new',
  marketNewness: 'new',
  endMarkets: ['transportation'],
});
const second = makeProject({ id: 'p2', name: 'Second', innovationType: 'adjacent', technologyNewness: 'base', marketNewness: 'base' });
// Stored defaults stay on an AI-adoption project (S-12), so without the filter it would count everywhere.
const { productivityIndex: _pi, ...aiFinancials } = product.financials;
const aiTool: PrismProject = {
  ...product,
  id: 'ai1',
  name: 'Formulation Copilot',
  trackType: 'ai-adoption',
  processVariant: 'rapid',
  gateNumber: 2,
  financials: { ...aiFinancials, ecv: null },
};

describe('product charts with an AI-adoption project', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
  });

  it('innovation mix counts product projects only', () => {
    render(<InnovationTypePieChart projects={[product, aiTool]} />);
    expect(screen.getByRole('heading', { name: 'The One Project Is Incremental' })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('stage funnel under a type filter does not count an AI-adoption project of that hidden type', () => {
    render(<PrismStageFunnelChart projects={[product, aiTool]} filterType="incremental" />);
    expect(screen.getByRole('heading', { name: '1 Active, in Development' })).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('stage funnel counts product projects only, and passes axe', async () => {
    const { container } = render(<PrismStageFunnelChart projects={[product, aiTool]} />);
    expect(screen.getByRole('heading', { name: '1 Active, in Development' })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('newness/risk matrix plots product projects only', () => {
    render(<NewnessRiskMatrix projects={[product, second, aiTool]} />);
    expect(screen.getByRole('heading', { name: '1 of 2 Projects Sits in a High-Risk Zone' })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('risk-return map says why the AI-adoption project is missing, apart from the unscored ones', () => {
    render(<PortfolioBubbleChart projects={[product, aiTool]} />);
    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted: Robo-Picker\. Excludes 1 AI-adoption project\./)).toBeInTheDocument();
  });

  it('end markets do not count the AI-adoption project as one without an ECV', () => {
    render(<EndMarketEcvChart projects={[product, aiTool]} />);
    expect(screen.getByText(/Excludes 1 AI-adoption project\./)).toBeInTheDocument();
    expect(screen.queryByText(/without an ECV or an end market/)).not.toBeInTheDocument();
  });

  it('bucket share leaves the AI-adoption project out of the basis', () => {
    render(
      <StrategicBucketsChart
        projects={[product, aiTool]}
        buckets={[{ id: 'b1', name: 'Incremental', targetAllocationPercent: 100 }]}
      />,
    );
    expect(screen.getByText(NOTE)).toBeInTheDocument();
  });

  it('Average Ps says it leaves the AI-adoption project out, while the active count keeps it', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis([product, aiTool], [])} gridlock={detectGridlock([], 10)} />);
    const psTile = screen.getByText('Average Ps (PRISM estimate)').closest('[class*="card"]') as HTMLElement;
    expect(within(psTile).getByText(NOTE)).toBeInTheDocument();
    const activeTile = screen.getByText('Active Projects').closest('[class*="card"]') as HTMLElement;
    expect(within(activeTile).getByText('2')).toBeInTheDocument();
  });

  it('roadmap keeps the AI-adoption project, in its own lane rather than its hidden type', async () => {
    const dated = (p: PrismProject): PrismProject => ({ ...p, targetLaunchDate: '2027-06-30', createdAt: '2026-01-01T00:00:00.000Z' });
    render(<ProductRoadmapTimeline projects={[dated(product), dated(aiTool)]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Table' }));
    const row = screen.getByRole('cell', { name: 'Formulation Copilot' }).closest('tr')!;
    expect(within(row).getByRole('cell', { name: 'AI Adoption' })).toBeInTheDocument();
  });

  it('dashboard offers no chip for an AI-adoption project’s hidden type, and a type filter leaves it out', async () => {
    const radicalTool = { ...aiTool, innovationType: 'radical' as const };
    useStore.setState({ prismProjects: [product, radicalTool], prismIdeas: [], gateReviews: [], isGateReviewsHydrated: true });
    render(<PrismDashboard />);
    const chips = screen.getByRole('group', { name: 'Filter by innovation type' });
    expect(within(chips).queryByRole('button', { name: 'Radical' })).toBeNull();

    await userEvent.click(within(chips).getByRole('button', { name: 'Incremental' }));
    const activeTile = screen.getByText('Active Projects').closest('[class*="card"]') as HTMLElement;
    expect(within(activeTile).getByText('1')).toBeInTheDocument();
    // Under a type filter the funnel does not count it either.
    expect(screen.getByRole('figure', { name: /^1 Active, in / })).not.toHaveTextContent('AI-adoption');
  });
});
