import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '../checkbox';

describe('Checkbox', () => {
  // A-18: print drops backgrounds, so a ticked box printed as unticked.
  it('keeps its fill in print', () => {
    render(<Checkbox aria-label="Include" defaultChecked />);
    expect(screen.getByRole('checkbox', { name: 'Include' })).toHaveClass('[print-color-adjust:exact]');
  });
});
