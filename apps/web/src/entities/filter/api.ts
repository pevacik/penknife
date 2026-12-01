import { httpClient } from '@/shared/api/httpClient';
import type { FilterField, FilterKind } from './types';

export interface CreateFilterFieldPayload {
  label: string;
  kind: FilterKind;
  options?: string[];
  sortOrder?: number;
  active?: boolean;
}

export interface UpdateFilterFieldPayload {
  label?: string;
  kind?: FilterKind;
  options?: string[];
  sortOrder?: number;
  active?: boolean;
}

export const filtersApi = {
  list(all = false): Promise<{ fields: FilterField[] }> {
    return httpClient.get<{ fields: FilterField[] }>(`/filters${all ? '?all=1' : ''}`);
  },

  create(payload: CreateFilterFieldPayload): Promise<{ field: FilterField }> {
    return httpClient.post<{ field: FilterField }>('/filters', payload);
  },

  update(id: string, payload: UpdateFilterFieldPayload): Promise<{ field: FilterField }> {
    return httpClient.patch<{ field: FilterField }>(`/filters/${id}`, payload);
  },

  remove(id: string): Promise<void> {
    return httpClient.delete<void>(`/filters/${id}`);
  },
};