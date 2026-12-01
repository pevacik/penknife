import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FILTER_KIND_LABEL, isFilterKind } from '@/entities/filter';
import type { FilterField, FilterKind } from '@/entities/filter';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Modal } from '@/shared/ui/Modal';
import { Select } from '@/shared/ui/Select';
import { useFiltersAdminStore } from '../model/store';
import styles from './ManageFilters.module.css';

interface FilterFieldModalProps {
  field?: FilterField;
  onClose: () => void;
}

const KIND_OPTIONS = Object.entries(FILTER_KIND_LABEL) as Array<[FilterKind, string]>;

export function FilterFieldModal({ field, onClose }: FilterFieldModalProps) {
  const create = useFiltersAdminStore((state) => state.create);
  const update = useFiltersAdminStore((state) => state.update);
  const error = useFiltersAdminStore((state) => state.error);
  const clearError = useFiltersAdminStore((state) => state.clearError);

  const builtIn = Boolean(field?.builtIn);
  const [label, setLabel] = useState(field?.label ?? '');
  const [kind, setKind] = useState<FilterKind>(field?.kind ?? 'text');
  const [optionsText, setOptionsText] = useState(field?.options.join(', ') ?? '');
  const [sortOrder, setSortOrder] = useState(String(field?.sortOrder ?? 50));
  const [active, setActive] = useState(field?.active ?? true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const parsedOptions = optionsText
    .split(',')
    .map((option) => option.trim())
    .filter(Boolean);

  const canSubmit =
    label.trim().length > 0 &&
    (!(!builtIn && kind === 'select') || parsedOptions.length > 0) &&
    !submitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setSubmitting(true);
    try {
      const base = {
        label: label.trim(),
        sortOrder: Number(sortOrder) || 0,
        active,
      };

      if (field) {
        const saved = await update(field.id, builtIn
          ? base
          : { ...base, kind, options: kind === 'select' ? parsedOptions : [] });
        if (saved) {
          onClose();
        }
      } else {
        const saved = await create({
          ...base,
          kind,
          options: kind === 'select' ? parsedOptions : [],
        });
        if (saved) {
          onClose();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={field ? 'Редактировать фильтр' : 'Новый фильтр'}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="filter-field-form" disabled={!canSubmit}>
            {submitting ? 'Сохранение…' : 'Сохранить'}
          </Button>
        </>
      }
    >
      <form id="filter-field-form" className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.label}>Название</span>
          <Input
            value={label}
            autoFocus
            placeholder="Например: Материал"
            onChange={(event) => setLabel(event.target.value)}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Тип поля</span>
          <Select
            value={kind}
            disabled={builtIn}
            onChange={(event) => {
              if (isFilterKind(event.target.value)) {
                setKind(event.target.value);
              }
            }}
          >
            {KIND_OPTIONS.map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </Select>
        </label>

        {!builtIn && kind === 'select' && (
          <label className={styles.field}>
            <span className={styles.label}>Варианты через запятую</span>
            <Input
              value={optionsText}
              placeholder="Сталь, Титан, Латунь"
              onChange={(event) => setOptionsText(event.target.value)}
            />
          </label>
        )}

        {builtIn && (
          <p className={styles.hint}>
            Встроенный фильтр: можно менять название, порядок и видимость. Тип и варианты фиксированы.
          </p>
        )}

        <label className={styles.field}>
          <span className={styles.label}>Порядок в списке</span>
          <Input
            value={sortOrder}
            inputMode="numeric"
            onChange={(event) => setSortOrder(event.target.value.replace(/\D/g, ''))}
          />
        </label>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>Показывать на главной</span>
        </label>

        {error && <p className={styles.error}>{error}</p>}
      </form>
    </Modal>
  );
}