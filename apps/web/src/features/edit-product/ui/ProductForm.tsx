import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { productionCountryOptions, useProductStore } from '@/entities/product';
import type { Product, ProductionCountry } from '@/entities/product';
import { useFilterFieldsStore } from '@/entities/filter';
import type { FilterField } from '@/entities/filter';
import { useCan } from '@/entities/session';
import { showNoPermissionToast } from '@/shared/lib/toast';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Select } from '@/shared/ui/Select';
import styles from './ProductForm.module.css';

interface FormValues {
  title: string;
  price: number;
  circulation: string;
  make50: boolean;
  productionCountry: ProductionCountry;
  tags: string;
  customFields: Record<string, string | boolean>;
}

interface ProductFormProps {
  product: Product;
  readOnly?: boolean;
}

function stringValue(value: string | boolean | undefined): string {
  return typeof value === 'string' ? value : '';
}

export function ProductForm({ product, readOnly: readOnlyProp = false }: ProductFormProps) {
  const updateProduct = useProductStore((state) => state.updateProduct);
  const filterFields = useFilterFieldsStore((state) => state.fields);
  const loadFilters = useFilterFieldsStore((state) => state.load);
  const canEdit = useCan('editProduct');
  const readOnly = readOnlyProp || !canEdit;

  const [values, setValues] = useState<FormValues>({
    title: product.title,
    price: product.price,
    circulation: product.circulation,
    make50: product.make50,
    productionCountry: product.productionCountry,
    tags: product.tags.join(', '),
    customFields: product.customFields ?? {},
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void loadFilters();
  }, [loadFilters]);

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }) as FormValues);
    setSaved(false);
  }

  function setCustomField(key: string, value: string | boolean) {
    setValues((prev) => ({
      ...prev,
      customFields: { ...prev.customFields, [key]: value },
    }));
    setSaved(false);
  }

  const customFilterFields = filterFields
    .filter((field) => !field.builtIn && field.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (readOnly) {
      showNoPermissionToast();
      return;
    }

    setSaving(true);
    try {
      await updateProduct(product.id, {
        title: values.title,
        price: values.price,
        circulation: values.circulation,
        make50: values.make50,
        productionCountry: values.productionCountry,
        tags: values.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        customFields: values.customFields,
      });
      setSaved(true);
    } catch {
      // keep the form open so the user can retry
    } finally {
      setSaving(false);
    }
  };

  function renderCustomField(field: FilterField) {
    if (field.kind === 'checkbox') {
      return (
        <label key={field.id} className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={values.customFields[field.key] === true}
            disabled={readOnly}
            onChange={(event) => setCustomField(field.key, event.target.checked)}
          />
          <span>{field.label}</span>
        </label>
      );
    }

    if (field.kind === 'select') {
      return (
        <label key={field.id} className={styles.field}>
          <span className={styles.label}>{field.label}</span>
          <Select
            value={stringValue(values.customFields[field.key])}
            disabled={readOnly}
            onChange={(event) => setCustomField(field.key, event.target.value)}
          >
            <option value="">Не выбрано</option>
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option}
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
          value={stringValue(values.customFields[field.key])}
          inputMode={field.kind === 'number' ? 'numeric' : 'text'}
          disabled={readOnly}
          onChange={(event) =>
            setCustomField(
              field.key,
              field.kind === 'number' ? event.target.value.replace(/\D/g, '') : event.target.value,
            )
          }
        />
      </label>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        <span className={styles.label}>Название изделия</span>
        <Input
          value={values.title}
          placeholder="Например: Складной нож"
          disabled={readOnly}
          onChange={(event) => setField('title', event.target.value)}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Цена, ₽</span>
        <Input
          value={values.price === 0 ? '' : String(values.price)}
          placeholder="Например: 1500"
          inputMode="numeric"
          disabled={readOnly}
          onChange={(event) =>
            setField('price', Number(event.target.value.replace(/\D/g, '')) || 0)
          }
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Тираж</span>
        <Input
          value={values.circulation}
          placeholder="Любое количество"
          inputMode="numeric"
          disabled={readOnly}
          onChange={(event) => setField('circulation', event.target.value.replace(/\D/g, ''))}
        />
      </label>

      <label className={styles.checkboxField}>
        <input
          type="checkbox"
          checked={values.make50}
          disabled={readOnly}
          onChange={(event) => setField('make50', event.target.checked)}
        />
        <span>Сделать 50</span>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Срок производства</span>
        <Select
          value={values.productionCountry}
          disabled={readOnly}
          onChange={(event) =>
            setField('productionCountry', event.target.value as ProductionCountry)
          }
        >
          {productionCountryOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Теги</span>
        <Input
          value={values.tags}
          placeholder="Слова через запятую, например: нож, сталь, подарок"
          disabled={readOnly}
          onChange={(event) => setField('tags', event.target.value)}
        />
      </label>

      {customFilterFields.map(renderCustomField)}

      {readOnly && (
        <p className={styles.readOnly}>
          Только просмотр: изменять карточки могут администратор и пользователи.
        </p>
      )}

      <div className={styles.actions}>
        <Button type="submit" disabled={saving} inactive={readOnly}>
          {saving ? 'Сохранение…' : 'Сохранить'}
        </Button>
        {saved && <span className={styles.saved}>Сохранено</span>}
      </div>
    </form>
  );
}