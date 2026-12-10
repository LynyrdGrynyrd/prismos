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

  it('removes the member its button names (U-05)', async () => {
    const onChange = vi.fn();
    render(<TeamMemberEditor members={MEMBERS} onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove team member 2' }));
    expect(onChange).toHaveBeenLastCalledWith([MEMBERS[0]]);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ada Chen' }));
    expect(onChange).toHaveBeenLastCalledWith([MEMBERS[1]]);
  });
});
