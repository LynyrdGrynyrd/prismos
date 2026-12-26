import { NextResponse } from 'next/server';
import type { MemberChange } from '@/platform/auth/members';

const ANSWERS: Record<Exclude<MemberChange, 'done'>, [status: number, error: string]> = {
  'not-found': [404, 'No member has that id'],
  'not-director': [403, 'Forbidden'],
  'last-director': [409, 'The team needs a director.'],
};

export function answerChange(change: MemberChange): NextResponse {
  if (change === 'done') return NextResponse.json({ ok: true });
  const [status, error] = ANSWERS[change];
  return NextResponse.json({ error }, { status });
}

/**
 * One JSON line, for the host's log search, for a change that lets someone into an account or shuts them
 * out: a director could take an account over with it. Account ids only, never an address or a token.
 */
export function logMemberChange(event: 'password-link' | 'two-factor-off' | 'member-removed', by: string, member: string): void {
  console.info(JSON.stringify({ event, by, member }));
}
