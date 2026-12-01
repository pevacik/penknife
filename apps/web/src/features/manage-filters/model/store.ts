import { create } from 'zustand';
import { filtersApi, useFilterFieldsStore } from '@/entities/filter';
import type { CreateFilterFieldPayload, FilterField, UpdateFilterFieldPayload } from '@/entities/filter';

interface FiltersAdminState {
  fields: FilterField[];
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  create: (payload: CreateFilterFieldPayload) => Promise<boolean>;
  update: (id: string, payload: UpdateFilterFieldPayload) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  clearError: () => void;
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function refreshVisibleFields(): Promise<void> {
  await useFilterFieldsStore.getState().load(true);
}

export const useFiltersAdminStore = create<FiltersAdminState>((set, get) => ({
  fields: [],
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null });
    try {
      const { fields } = await filtersApi.list(true);
      set({ fields, loading: false });
    } catch (error) {
      set({ loading: false, error: message(error, 'Не удалось загрузить фильтры') });
    }
  },

  create: async (payload) => {
    set({ error: null });
    try {
      await filtersApi.create(payload);
      await get().load();
      await refreshVisibleFields();
      return true;
    } catch (error) {
      set({ error: message(error, 'Не удалось создать фильтр') });
      return false;
    }
  },

  update: async (id, payload) => {
    set({ error: null });
    try {
      await filtersApi.update(id, payload);
      await get().load();
      await refreshVisibleFields();
      return true;
    } catch (error) {
      set({ error: message(error, 'Не удалось сохранить фильтр') });
      return false;
    }
  },

  remove: async (id) => {
    set({ error: null });
    try {
      await filtersApi.remove(id);
      await get().load();
      await refreshVisibleFields();
      return true;
    } catch (error) {
      set({ error: message(error, 'Не удалось удалить фильтр') });
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));