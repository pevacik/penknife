import { create } from 'zustand';

export type FilterValue = string | boolean;

interface FilterState {
  values: Record<string, FilterValue>;
  setValue: (key: string, value: FilterValue) => void;
  reset: () => void;
}

export const useFilterStore = create<FilterState>((set) => ({
  values: {},
  setValue: (key, value) =>
    set((state) => ({
      values: { ...state.values, [key]: value },
    })),
  reset: () => set({ values: {} }),
}));