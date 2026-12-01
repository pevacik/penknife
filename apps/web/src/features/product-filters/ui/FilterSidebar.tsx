import { useEffect } from 'react';
import { productionCountryOptions } from '@/entities/product';
import { useFilterFieldsStore } from '@/entities/filter';
import type { FilterField } from '@/entities/filter';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import { useFilterStore } from '../model/store';
import styles from './FilterSidebar.module.css';

function stringValue(value: string | boolean | undefined): string {
  return typeof value === 'string' ? value : '';
}

function fieldOptions(field: FilterField): Array<{ value: string; label: string }> {
  if (field.builtIn === 'country') {
    return [{ value: 'all', label: 'Оба' }, ...productionCountryOptions];
  }

  return [
    { value: '', label: 'Все' },
    ...field.options.map((option) => ({ value: option, label: option })),
  ];
}

export function FilterSidebar() {
  const fields = useFilterFieldsStore((state) => state.fields);
  const load = useFilterFieldsStore((state) => state.load);
  const values = useFilterStore((state) => state.values);
  const setValue = useFilterStore((state) => state.setValue);
  const reset = useFilterStore((state) => state.reset);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleFields = fields.filter((field) => field.active);

  return (
    <aside className={styles.sidebar}>
      <h2 className={styles.heading}>Фильтры</h2>

      <Button variant="ghost" className={styles.reset} onClick={reset}>
        Сброс фильтров
      </Button>

      {visibleFields.map((field) => {
        const value = values[field.key];

        if (field.kind === 'checkbox') {
          return (
            <label key={field.id} className={styles.checkboxField}>
              <input
                type="checkbox"
                checked={value === true}
                onChange={(event) => setValue(field.key, event.target.checked)}
              />
              <span>{field.label}</span>
            </label>
          );
        }

        if (field.kind === 'select') {
          const current = stringValue(value) || (field.builtIn === 'country' ? 'all' : '');
          return (
            <label key={field.id} className={styles.field}>
              <span className={styles.label}>{field.label}</span>
              <Select value={current} onChange={(event) => setValue(field.key, event.target.value)}>
                {fieldOptions(field).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </label>
          );
        }

        return (
          <label key={field.id} className={styles.field}>
            <span className={styles.label}>{field.label}</span>
            <Input
              inputMode={field.kind === 'number' ? 'numeric' : 'text'}
              value={stringValue(value)}
              placeholder={field.kind === 'number' ? 'Например: 1000' : 'Начните вводить'}
              onChange={(event) =>
                setValue(
                  field.key,
                  field.kind === 'number' ? event.target.value.replace(/\D/g, '') : event.target.value,
                )
              }
            />
          </label>
        );
      })}
    </aside>
  );
}