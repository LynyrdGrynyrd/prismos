import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
