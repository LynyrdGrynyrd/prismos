import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import AppError from '../(app)/error';
import PublicError from '../(public)/error';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';

function Broken(): never {
  throw new Error('boom');
}

describe('the error screens', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['in the app', AppError],
    ['outside it', PublicError],
  ])('%s offer another try and the details to report', async (_where, Screen) => {
    const reset = vi.fn();
    const { container } = render(<Screen error={new Error('boom')} reset={reset} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy details' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledOnce();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('a section that fails offers them too', () => {
    render(
      <SectionErrorBoundary fallbackLabel="Scenarios">
        <Broken />
      </SectionErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong in Scenarios')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy details' })).toBeInTheDocument();
  });
});
