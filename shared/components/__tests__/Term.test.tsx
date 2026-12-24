import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { TERMS } from '@/shared/lib/terms';
import { Term, TermText } from '../Term';

describe('Term', () => {
  it('opens its one-sentence definition from the word itself, on focus and on a tap', () => {
    render(<Term id="ECV" />);
    const word = screen.getByRole('button', { name: 'ECV' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.click(word);
    expect(screen.getByRole('tooltip')).toHaveTextContent(TERMS.ECV);
    expect(word).toHaveAccessibleDescription(TERMS.ECV);
  });

  it('keeps the words around the term when it is given some', () => {
    render(<Term id="Ps">Ps (PRISM estimate)</Term>);
    fireEvent.focus(screen.getByRole('button', { name: 'Ps (PRISM estimate)' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent(TERMS.Ps);
  });

  it('is an icon that asks the question where the word is already a control or a heading', async () => {
    const { container } = render(<Term id="Red flag" icon />);
    fireEvent.focus(screen.getByRole('button', { name: 'What is Red flag?' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent(TERMS['Red flag']);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('TermText', () => {
  it('defines each abbreviation at its first mention only, and changes no words', () => {
    const text = 'PI is ECV per dollar. A high PI with a low Ps is a gamble.';
    const { container } = render(<TermText>{text}</TermText>);
    expect(container.textContent).toBe(text);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['PI', 'ECV', 'Ps']);
  });

  it('leaves ordinary words and longer words alone, and the term a page is about', () => {
    render(<TermText except="PRISM">PRISM on PrismOS: an incremental PIN, not a radical ECVs.</TermText>);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
