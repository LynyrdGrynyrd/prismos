import type { GateReviewAttendee } from '@/modules/gates/model/gate-review';

/**
 * A review's attendees as a save sends them, each sign-off under the account that ticked it: one
 * stored before stays as it was stored, and a new one takes the sender's name and, with `now`, that date.
 */
export function withSigners(sent: readonly GateReviewAttendee[], stored: readonly GateReviewAttendee[], sender: string, now?: string): GateReviewAttendee[] {
  return sent.map((attendee) => {
    const { signedBy: _claimed, ...rest } = attendee;
    if (!attendee.signedOff) return rest;
    return stored.find((known) => known.id === attendee.id && known.signedOff) ?? { ...rest, signedBy: sender, ...(now !== undefined && { signedAt: now }) };
  });
}
