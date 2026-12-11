import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model';
import HomePage from '../(public)/page';

describe('the landing route', () => {
  it('counts the methodology frameworks from the list itself (U-15)', () => {
    render(<HomePage />);
    expect(screen.getByText(`Interactive reference for ${METHODOLOGY_FRAMEWORKS.length} innovation frameworks`)).toBeInTheDocument();
  });
});
