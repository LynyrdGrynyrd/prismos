import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store';
import { FinancialModelingView } from '../FinancialModelingView';

describe('FinancialModelingView', () => {
  beforeEach(() => useStore.setState({ prismProjects: [] }));

  it('names a missing project in a level-1 heading, with a way back (U-13)', async () => {
    const { container } = render(<FinancialModelingView projectId="proj-missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
    expect(await axe(container)).toHaveNoViolations();
  });
});
