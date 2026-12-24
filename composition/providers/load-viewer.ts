import { useStore } from '@/composition/store';
import { getUserRole } from '@/platform/auth/permissions';

/**
 * Puts the signed-in member and their role in the store: a page shows a control only to a role the
 * API lets use it (D-02), and each member scores as themselves. The auth client is loaded here, not
 * on every page, so it stays out of localStorage mode's bundle.
 */
export async function loadViewer(): Promise<void> {
  const { authClient } = await import('@/platform/auth/auth-client');
  const { data } = await authClient.getSession();
  const user = data?.user;
  useStore.setState({ viewerRole: user ? getUserRole(user) : null, viewer: user ? { id: user.id, name: user.name } : null });
}
