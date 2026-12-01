import { create } from 'zustand';
import { filtersApi } from '../api';
import { DEFAULT_FILTER_FIELDS } from '../types';
import type { FilterField } from '../types';

interface FilterFieldsState {
  fields: FilterField[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export const useFilterFieldsStore = create<FilterFieldsState>((set, get) => ({
  fields: DEFAULT_FILTER_FIELDS,
  loading: false,
  error: null,
  loaded: false,

  load: async (force = false) => {
    if (get().loaded && !force) {
      return;
    }

    set({ loading: true, error: null });
    try {
      const { fields } = await filtersApi.list();
      set({
        fields,
        loading: false,
        loaded: true,
      });
    } catch (error) {
      set({
        loading: false,
        loaded: false,
        error: message(error, 'Не удалось загрузить фильтры'),
      });
    }
  },
}));