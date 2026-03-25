import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AiPromptsTab } from '../ai-prompts-tab';
import type { Project } from '@/types/project';

// Mock sonner
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock next/link
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Minimal PIC Project for testing
const mockProject: Project = {
  id: 'test-project-1',
  name: 'Test Project',
  description: 'A test project',
  stageTemplateId: 'default',
  stageId: 'development',
  gateStatus: 'idle',
  projectType: 'full',
  priority: 'high',
  status: 'active',
  sector: 'technology',
  partnerName: 'Test Partner',
  teamMembers: [],
  stakeholders: [],
  tasks: [],
  milestones: [],
  deliverables: [],
  risks: [],
  revenueProjections: [],
  evaluations: [],
  auditLog: [],
  comments: [],
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

// Mock PrismProject in store
const mockPrismProject = {
  id: 'test-project-1',
  name: 'Test Project',
  description: 'A test project for AI prompts',
  stage: 'development' as const,
  gateNumber: 3,
  innovationType: 'adjacent' as const,
  processVariant: 'full' as const,
  trackType: 'commercial' as const,
  status: 'active' as const,
  trl: 5,
  lead: 'John',
  sponsor: 'Jane',
  tags: ['test'],
  vocEvidenceNotes: '',
  prismEvaluations: [],
  gateDecisions: [],
  financials: {
    ecv: 1000,
    pv: 5000,
    devCost: 500,
    commercializationCost: 300,
    resourcesRemaining: 400,
    resourcesRemainingUnit: '$K' as const,
    probabilityCommercialSuccess: 0.6,
    probabilityTechnicalSuccess: 0.5,
  },
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

// Mock the store
const mockStoreState = {
  prismProjects: [mockPrismProject],
};

vi.mock('@/store', () => ({
  useStore: (selector: (state: typeof mockStoreState) => unknown) =>
    selector(mockStoreState),
}));

describe('AiPromptsTab', () => {
  beforeEach(() => {
    mockStoreState.prismProjects = [mockPrismProject];
  });

  it('renders AI Prompt Generation heading', () => {
    render(<AiPromptsTab project={mockProject} />);
    expect(screen.getByText('AI Prompt Generation')).toBeInTheDocument();
  });

  it('renders three prompt type tabs', () => {
    render(<AiPromptsTab project={mockProject} />);
    expect(screen.getByRole('tab', { name: /prism/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /portfolio/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /gate/i })).toBeInTheDocument();
  });

  it('renders copy-to-clipboard button', () => {
    render(<AiPromptsTab project={mockProject} />);
    const copyButtons = screen.getAllByTestId('copy-prompt-button');
    expect(copyButtons.length).toBeGreaterThan(0);
  });

  it('renders LLM paste instruction', () => {
    render(<AiPromptsTab project={mockProject} />);
    expect(
      screen.getByText(/paste this prompt into Claude, ChatGPT, Gemini/i),
    ).toBeInTheDocument();
  });

  it('renders prompt preview content', () => {
    render(<AiPromptsTab project={mockProject} />);
    // The PRISM prompt should contain project name
    const preElements = document.querySelectorAll('pre');
    expect(preElements.length).toBeGreaterThan(0);
    // At least one pre should contain the project name
    const hasProjectName = Array.from(preElements).some((pre) =>
      pre.textContent?.includes('Test Project'),
    );
    expect(hasProjectName).toBe(true);
  });

  it('shows fallback when no PrismProject found', () => {
    mockStoreState.prismProjects = [];
    render(<AiPromptsTab project={mockProject} />);
    expect(
      screen.getByText(/no PRISM project data found/i),
    ).toBeInTheDocument();
  });
});
