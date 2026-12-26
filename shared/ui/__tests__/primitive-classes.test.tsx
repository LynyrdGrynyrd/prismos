import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from '../alert-dialog';
import { Button } from '../button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../dialog';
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

  // Opened where its trigger sits, it took a table header's capitals and its single line, and the next
  // card covered it.
  it('opens a tooltip on the page itself, outside the trigger’s table or card', () => {
    const { container } = render(
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Ps</TooltipTrigger>
          <TooltipContent data-testid="content">Chance the project succeeds.</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.getByTestId('content')).toHaveClass('max-w-80');
    expect(container).not.toContainElement(screen.getByTestId('content'));
  });

  describe.each([
    [
      'dialog',
      <Dialog key="dialog" open>
        <DialogContent>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Signs you out everywhere else.</DialogDescription>
          <DialogFooter>
            <Button>Cancel</Button>
            <Button>Change Password</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    ],
    [
      'alertdialog',
      <AlertDialog key="alertdialog" open>
        <AlertDialogContent>
          <AlertDialogTitle>Clear everything?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button>Export JSON</Button>
            <AlertDialogAction>Clear</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    ],
  ])('a %s', (role, dialog) => {
    // One taller than the screen was cut at both ends, its buttons out of reach.
    it('stays inside the visible screen and scrolls', () => {
      render(dialog);
      expect(screen.getByRole(role)).toHaveClass('max-h-[95dvh]', 'overflow-y-auto');
    });

    it('keeps its buttons 8px apart, stacked on a phone or side by side', () => {
      render(dialog);
      const cancel = screen.getByRole('button', { name: 'Cancel' });
      expect(cancel.parentElement).toHaveClass('flex-col-reverse', 'gap-2');
      expect(cancel.className).not.toMatch(/(?:^| )(?:\w+:)?mt-/);
    });
  });
});
