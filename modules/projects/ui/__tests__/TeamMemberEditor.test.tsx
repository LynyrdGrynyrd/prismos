import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import type { PrismTeamMember } from '@/modules/projects/model/prism-project';
import { TeamMemberEditor } from '../TeamMemberEditor';

const MEMBERS: PrismTeamMember[] = [
  { id: 'm-1', name: 'Ada Chen', role: 'Process engineer', allocationPercent: 50 },
  { id: 'm-2', name: '', role: '', allocationPercent: 0 },
];

describe('TeamMemberEditor', () => {
  it('names every control in each row, with the row it belongs to (U-05)', async () => {
    const { container } = render(<TeamMemberEditor members={MEMBERS} onChange={vi.fn()} />);

    for (const row of [1, 2]) {
      expect(screen.getByRole('textbox', { name: `Team member ${row} name` })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: `Team member ${row} role` })).toBeInTheDocument();
      expect(screen.getByRole('spinbutton', { name: `Team member ${row} allocation (%)` })).toBeInTheDocument();
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  // Owner, 2026-12-15: the columns had placeholders only, and 150% went into the store.
  it('labels its columns and keeps an allocation from 0 to 100%', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TeamMemberEditor members={[MEMBERS[0]!]} onChange={onChange} />);

    for (const header of ['Name', 'Role', 'Allocation (%)']) expect(screen.getByText(header)).toBeVisible();
    const allocation = screen.getByRole('spinbutton', { name: 'Team member 1 allocation (%)' });
    await user.type(allocation, '0');

    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ allocationPercent: 100 })]);
  });

  it('draws its inputs on the theme input surface, not a light-only fill (B-06)', () => {
    render(<TeamMemberEditor members={MEMBERS} onChange={vi.fn()} />);

    const inputs = [
      screen.getByRole('textbox', { name: 'Team member 1 name' }),
      screen.getByRole('textbox', { name: 'Team member 1 role' }),
      screen.getByRole('spinbutton', { name: 'Team member 1 allocation (%)' }),
    ];
    for (const input of inputs) {
      // bg-white/50 has no dark variant: near-white text on pale gray, 2.63:1 in dark.
      expect(input.className).not.toMatch(/\bbg-white/);
      expect(input).toHaveClass('bg-background', 'border-input');
      expect(input).not.toHaveClass('border-0');
    }
  });

  it('removes the member its button names (U-05)', async () => {
    const onChange = vi.fn();
    render(<TeamMemberEditor members={MEMBERS} onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove team member 2' }));
    expect(onChange).toHaveBeenLastCalledWith([MEMBERS[0]]);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ada Chen' }));
    expect(onChange).toHaveBeenLastCalledWith([MEMBERS[1]]);
  });
});
