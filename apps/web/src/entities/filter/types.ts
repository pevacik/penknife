export type FilterKind = 'text' | 'number' | 'select' | 'checkbox';

export interface FilterField {
  id: string;
  key: string;
  label: string;
  kind: FilterKind;
  options: string[];
  builtIn: string | null;
  sortOrder: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomFilterValue {
  value: string | boolean;
  kind: FilterKind;
}

export type CustomFilters = Record<string, CustomFilterValue>;

export const FILTER_KIND_LABEL: Record<FilterKind, string> = {
  text: 'Текст',
  number: 'Число (не больше)',
  select: 'Справочник',
  checkbox: 'Чекбокс',
};

export const DEFAULT_FILTER_FIELDS: FilterField[] = [
  {
    id: 'builtin-circulation',
    key: 'circulation',
    label: 'Тираж',
    kind: 'number',
    options: [],
    builtIn: 'circulation',
    sortOrder: 10,
    active: true,
  },
  {
    id: 'builtin-country',
    key: 'country',
    label: 'Сроки',
    kind: 'select',
    options: ['russia', 'china'],
    builtIn: 'country',
    sortOrder: 20,
    active: true,
  },
  {
    id: 'builtin-maxBudget',
    key: 'maxBudget',
    label: 'Бюджет, ₽',
    kind: 'number',
    options: [],
    builtIn: 'maxBudget',
    sortOrder: 30,
    active: true,
  },
  {
    id: 'builtin-make50',
    key: 'make50',
    label: 'Сделать 50',
    kind: 'checkbox',
    options: [],
    builtIn: 'make50',
    sortOrder: 40,
    active: true,
  },
];

export function isFilterKind(value: unknown): value is FilterKind {
  return value === 'text' || value === 'number' || value === 'select' || value === 'checkbox';
}