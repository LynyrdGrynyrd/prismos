import { toast } from 'sonner';
import { getRepo } from './repo-ref';
import type { Repository } from '@/repo/types';

export interface EntityCrud {
  load: () => Promise<void>;
  add: (input: any) => Promise<void>;
  update: (id: string, patch: any) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

type RepoSlice = {
  list(): Promise<any[]>;
  create(input: any): Promise<any>;
  update(id: string, patch: any): Promise<any>;
  delete(id: string): Promise<void>;
};

export function createEntityCrud<T extends { id: string }>(
  stateKey: string,
  repoKey: keyof Repository,
  label: string,
) {
  return (set: Function, _get: Function): EntityCrud => {
    const repo = () => getRepo()[repoKey] as RepoSlice;

    const load = async () => {
      try {
        const items = await repo().list();
        set({ [stateKey]: items });
      } catch (error) {
        console.error(`Failed to load ${label}:`, error);
        toast.error(`Failed to load ${label}`);
      }
    };

    const add = async (input: any): Promise<void> => {
      try {
        const item: T = await repo().create(input);
        set((state: any) => ({ [stateKey]: [...state[stateKey], item] }));
        toast.success(`${label} added`);
      } catch (error) {
        console.error(`Failed to add ${label}:`, error);
        toast.error(`Failed to add ${label}`);
      }
    };

    const update = async (id: string, patch: any): Promise<void> => {
      try {
        const updated: T = await repo().update(id, patch);
        set((state: any) => ({
          [stateKey]: state[stateKey].map((item: T) => (item.id === id ? updated : item)),
        }));
      } catch (error) {
        console.error(`Failed to update ${label}:`, error);
        toast.error(`Failed to save ${label}`);
      }
    };

    const remove = async (id: string) => {
      try {
        await repo().delete(id);
        set((state: any) => ({
          [stateKey]: state[stateKey].filter((item: T) => item.id !== id),
        }));
        toast.success(`${label} removed`);
      } catch (error) {
        console.error(`Failed to delete ${label}:`, error);
        toast.error(`Failed to delete ${label}`);
      }
    };

    return { load, add, update, remove };
  };
}
