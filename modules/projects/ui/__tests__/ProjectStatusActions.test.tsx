import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { ProjectStatusActions } from '../ProjectStatusActions';

function Harness({ initial, stage = 'development' }: { initial: PrismProject['status']; stage?: PrismProject['stage'] }) {
  const [status, setStatus] = useState(initial);
  return <ProjectStatusActions status={status} stage={stage} onStatusChange={setStatus} />;
}

describe('ProjectStatusActions focus', () => {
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

it('says Kill, the word the gate review uses', async () => {
  render(<Harness initial="active" stage="development" />);
  await userEvent.click(screen.getByRole('button', { name: 'Kill' }));
  expect(await screen.findByRole('alertdialog', { name: 'Kill this project?' })).toHaveTextContent('You can restore it within 30 days.');
});

describe('the reason of a Kill', () => {
  const open = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Kill' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    return { kill: () => userEvent.click(dialog.getByRole('button', { name: 'Kill' })), radios: () => dialog.getAllByRole('radio'), dialog };
  };

  it('is asked for before the Kill goes through, and the arrows move it', async () => {
    const onStatusChange = vi.fn();
    const { baseElement } = render(<ProjectStatusActions status="active" stage="development" onStatusChange={onStatusChange} />);
    const { kill, radios, dialog } = await open();
    expect(radios().map((radio) => [radio.textContent, radio.getAttribute('aria-checked')])).toEqual([
      ['Technical', 'false'], ['Market', 'false'], ['Priorities', 'false'], ['Licensed out', 'false'], ['Spun out', 'false'],
    ]);

    await kill();
    expect(dialog.getByRole('alert')).toHaveTextContent('Choose a reason');
    expect(dialog.getByRole('radiogroup', { name: 'Reason' })).toHaveAccessibleDescription('Choose a reason');
    expect(radios()[0]).toHaveFocus();
    expect(onStatusChange).not.toHaveBeenCalled();
    expect(await axe(baseElement)).toHaveNoViolations();

    await userEvent.keyboard('{ArrowRight}');
    expect(radios()[1]).toHaveFocus();
    expect(dialog.queryByRole('alert')).toBeNull();
    await kill();
    expect(onStatusChange).toHaveBeenCalledExactlyOnceWith('killed', 'market');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('is asked for anew once the dialog was closed', async () => {
    render(<Harness initial="active" />);
    const first = await open();
    await userEvent.click(first.dialog.getByRole('radio', { name: 'Market' }));
    await userEvent.click(first.dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    for (const radio of (await open()).radios()) expect(radio).toHaveAttribute('aria-checked', 'false');
  });
});

describe('ProjectStatusActions restore window', () => {
  it('says on screen when the restore window closed, not only in a title', () => {
    // Noon UTC: Apr 17 in every time zone from UTC-11 to UTC+11.
    render(<ProjectStatusActions status="killed" stage="development" killedAt="2026-03-18T10:00:00.000Z" onStatusChange={() => {}} />);

    const restore = screen.getByRole('button', { name: 'Restore' });
    expect(restore).toBeDisabled();
    expect(restore).not.toHaveAttribute('title');
    expect(screen.getByText('Restore window closed Apr 17, 2026')).toBeVisible();
  });

  it('offers Restore with no note inside the window', () => {
    render(<ProjectStatusActions status="killed" stage="development" killedAt={new Date().toISOString()} onStatusChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Restore' })).toBeEnabled();
    expect(screen.queryByText(/Restore window closed/)).toBeNull();
  });
});

