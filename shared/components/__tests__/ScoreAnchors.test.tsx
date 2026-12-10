import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { ScoreAnchors } from '../ScoreAnchors';

describe('ScoreAnchors', () => {
  it('shows the anchors in sentence case, the high one at the right (P-10)', async () => {
    const { container } = render(<ScoreAnchors low="Me-too product" high="Clear unique capabilities" />);

    const low = screen.getByText('Me-too product');
    const high = screen.getByText('Clear unique capabilities');
    expect(container.querySelector('.uppercase')).toBeNull();
    expect(high).toHaveClass('text-right');
    expect(low).not.toHaveClass('text-right');
    expect(await axe(container)).toHaveNoViolations();
  });
});
