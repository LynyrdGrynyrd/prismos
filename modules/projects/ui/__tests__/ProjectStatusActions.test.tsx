import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { ProjectStatusActions } from '../ProjectStatusActions';

function Harness({ initial, stage = 'development' }: { initial: PrismProject['status']; stage?: PrismProject['stage'] }) {
  const [status, setStatus] = useState(initial);
  return <ProjectStatusActions status={status} stage={stage} onStatusChange={setStatus} />;
}

describe('ProjectStatusActions focus (B-09)', () => {
  it('keeps focus in the status actions when a change swaps the buttons', async () => {
    const user = userEvent.setup();
    render(<Harness initial="active" />);

    screen.getByRole('button', { name: 'Put On Hold' }).focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Reactivate' })).toHaveFocus();
  });

  it('keeps focus in the status actions after a confirmed change', async () => {
    const user = userEvent.setup();
    render(<Harness initial="active" stage="launch" />);

    await user.click(screen.getByRole('button', { name: 'Mark Complete' }));
    await user.click(await screen.findByRole('button', { name: 'Mark Complete' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Reopen' })).toHaveFocus());
    // Radix returns focus once the dialog has gone; it must not take it back to <body>.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('button', { name: 'Reopen' })).toHaveFocus();
  });
});
