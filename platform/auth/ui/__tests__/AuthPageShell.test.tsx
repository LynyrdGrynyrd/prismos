import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { AuthPageShell } from '../AuthPageShell';

describe('AuthPageShell', () => {
  // D-22: at 375 px the w-full card touched both screen edges.
  it('keeps a gutter around the card on a narrow screen', () => {
    render(
      <AuthPageShell>
        <p>Card</p>
      </AuthPageShell>,
    );
    expect(screen.getByRole('main')).toHaveClass('px-4');
  });

  it('says once that this mode is an experimental preview, with an icon', async () => {
    const { container } = render(
      <AuthPageShell>
        <h1>Sign In</h1>
      </AuthPageShell>,
    );
    const notice = screen.getByRole('note');
    expect(notice).toHaveTextContent('Accounts and shared data are an experimental preview.');
    expect(notice.querySelector('svg')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});
