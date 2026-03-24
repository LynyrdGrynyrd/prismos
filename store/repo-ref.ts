import type { Repository } from '@/repo/types';

let repoRef: Repository | null = null;

export function setRepo(repo: Repository) {
  if (repoRef) {
    console.warn('[repo-ref] setRepo called again — likely HMR. Replacing instance.');
  }

  repoRef = repo;
}

export function getRepo(): Repository {
  if (!repoRef) {
    throw new Error('Repository not initialized. Ensure StoreProvider has mounted.');
  }

  return repoRef;
}
