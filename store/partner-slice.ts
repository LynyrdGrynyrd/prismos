import type { StateCreator } from 'zustand';
import type { Partner } from '@/types/portfolio';
import { createEntityCrud } from './create-entity-slice';
import type { AppStore } from './index';

export interface PartnerSlice {
  partners: Partner[];
  loadPartners: () => Promise<void>;
  addPartner: (partner: Omit<Partner, 'id'>) => Promise<void>;
  updatePartner: (id: string, patch: Partial<Partner>) => Promise<void>;
  deletePartner: (id: string) => Promise<void>;
}

const crud = createEntityCrud<Partner>('partners', 'partners', 'partner');

export const createPartnerSlice: StateCreator<AppStore, [], [], PartnerSlice> = (set, get) => {
  const { load, add, update, remove } = crud(set, get);
  return {
    partners: [],
    loadPartners: load,
    addPartner: add,
    updatePartner: update,
    deletePartner: remove,
  };
};
