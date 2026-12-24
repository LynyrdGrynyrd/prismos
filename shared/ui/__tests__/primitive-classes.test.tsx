import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../button';
import { Select, SelectTrigger, SelectValue } from '../select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../tooltip';

describe('shared primitives', () => {
  // A <button> centers its text, which showed as soon as a long value wrapped.
  it('aligns a select value left', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Algorithm">
          <SelectValue placeholder="Pick one" />
        </SelectTrigger>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: 'Algorithm' })).toHaveClass('text-left');
  });

  it.each(['outline', 'ghost'] as const)('hovers the %s button on the quiet surface, not the amber accent', (variant) => {
    render(<Button variant={variant}>Edit</Button>);
    const button = screen.getByRole('button', { name: 'Edit' });
    expect(button).toHaveClass('hover:bg-muted', 'hover:text-foreground');
    expect(button.className).not.toMatch(/hover:bg-accent/);
  });

  // It opens inside its trigger's parent, and a table header is uppercase, one line and tracked out.
  it('reads as plain wrapped text wherever a tooltip opens', () => {
    render(
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Ps</TooltipTrigger>
          <TooltipContent data-testid="content">Chance the project succeeds.</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByTestId('content')).toHaveClass(
      'normal-case', 'whitespace-normal', 'tracking-normal', 'font-normal', 'text-left', 'max-w-80',
    );
  });
});
