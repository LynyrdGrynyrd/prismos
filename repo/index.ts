export { createLocalStorageRepo } from './local-storage';
export type { Repository } from './types';

export async function createRepo(
  seedData: Parameters<typeof import('./local-storage').createLocalStorageRepo>[0],
): Promise<import('./types').Repository> {
  if (process.env.NEXT_PUBLIC_USE_TURSO === 'true') {
    const { createTursoRepo } = await import('./turso-repo');
    return createTursoRepo();
  }
  const { createLocalStorageRepo } = await import('./local-storage');
  return createLocalStorageRepo(seedData);
}
