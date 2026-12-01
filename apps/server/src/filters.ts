import { randomUUID } from 'node:crypto';
import { prisma } from './db';
import type { FilterKind } from './types';

export const FILTER_KINDS: FilterKind[] = ['text', 'number', 'select', 'checkbox'];

export interface FilterFieldRow {
  id: string;
  key: string;
  label: string;
  kind: string;
  options: string[];
  builtIn: string | null;
  sortOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedFilterField extends Omit<FilterFieldRow, 'createdAt' | 'updatedAt'> {
  kind: FilterKind;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_FILTER_FIELDS = [
  { key: 'circulation', label: 'Тираж', kind: 'number', options: [], builtIn: 'circulation', sortOrder: 10 },
  { key: 'country', label: 'Сроки', kind: 'select', options: ['russia', 'china'], builtIn: 'country', sortOrder: 20 },
  { key: 'maxBudget', label: 'Бюджет, ₽', kind: 'number', options: [], builtIn: 'maxBudget', sortOrder: 30 },
  { key: 'make50', label: 'Сделать 50', kind: 'checkbox', options: [], builtIn: 'make50', sortOrder: 40 },
];

export function isFilterKind(value: unknown): value is FilterKind {
  return typeof value === 'string' && (FILTER_KINDS as string[]).includes(value);
}

export function normalizeLabel(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

export function normalizeOptions(value: unknown): string[] {
  if (!Array.isArray(value)) {
    if (typeof value !== 'string') {
      return [];
    }
    return uniqueOptions(value.split(','));
  }
  return uniqueOptions(value.filter((item): item is string => typeof item === 'string'));
}

function uniqueOptions(values: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const trimmed = value.trim().slice(0, 80);
    const normalized = trimmed.toLowerCase();
    if (!trimmed || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(trimmed);
    if (result.length >= 50) {
      break;
    }
  }

  return result;
}

export function normalizeSortOrder(value: unknown, fallback = 0): number {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(10000, Math.floor(number))) : fallback;
}

export function makeCustomKey(): string {
  return `custom_${randomUUID()}`;
}

export function serializeFilterField(field: FilterFieldRow): SerializedFilterField {
  return {
    id: field.id,
    key: field.key,
    label: field.label,
    kind: isFilterKind(field.kind) ? field.kind : 'text',
    options: field.options,
    builtIn: field.builtIn,
    sortOrder: field.sortOrder,
    active: field.active,
    createdAt: field.createdAt.toISOString(),
    updatedAt: field.updatedAt.toISOString(),
  };
}

/** Создаёт стандартные фильтры один раз; названия, изменённые админом, не перетираются. */
export async function ensureFilterFields(): Promise<void> {
  await prisma.filterField.createMany({
    data: DEFAULT_FILTER_FIELDS.map((field) => ({ ...field, active: true })),
    skipDuplicates: true,
  });
}