'use client';

import { useUser } from '@clerk/nextjs';
import { getUserRole, type UserRole } from './permissions';

export function useRole(): UserRole {
  const { user } = useUser();

  if (!user) {
    return 'viewer';
  }

  return getUserRole((user.publicMetadata ?? {}) as Record<string, unknown>);
}
