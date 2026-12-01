import { useEffect, useState } from 'react';
import { FILTER_KIND_LABEL } from '@/entities/filter';
import type { FilterField } from '@/entities/filter';
import { Button } from '@/shared/ui/Button';
import { useFiltersAdminStore } from '../model/store';
import { FilterFieldModal } from './FilterFieldModal';
import styles from './ManageFilters.module.css';

export function FiltersPanel() {
  const fields = useFiltersAdminStore((state) => state.fields);
  const loading = useFiltersAdminStore((state) => state.loading);
  const error = useFiltersAdminStore((state) => state.error);
  const load = useFiltersAdminStore((state) => state.load);
  const remove = useFiltersAdminStore((state) => state.remove);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<FilterField | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (field: FilterField) => {
    if (!window.confirm(`Удалить фильтр «${field.label}»?`)) {
      return;
    }
    await remove(field.id);
  };

  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h1 className={styles.heading}>Фильтры</h1>
          <p className={styles.subtitle}>
            Новые фильтры становятся полями карточек и доступны на главной странице.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>Добавить фильтр</Button>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {loading && fields.length === 0 ? (
        <p className={styles.state}>Загрузка…</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Название</th>
                <th>Тип</th>
                <th>Варианты</th>
                <th>Порядок</th>
                <th>На главной</th>
                <th>Ключ</th>
                <th aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field.id}>
                  <td>
                    <span className={styles.label}>{field.label}</span>
                    {field.builtIn && <span className={styles.badge}>встроенный</span>}
                  </td>
                  <td>{FILTER_KIND_LABEL[field.kind]}</td>
                  <td className={styles.options}>
                    {field.options.length > 0 ? field.options.join(', ') : '—'}
                  </td>
                  <td>{field.sortOrder}</td>
                  <td>{field.active ? 'Да' : 'Нет'}</td>
                  <td className={styles.key}>{field.key}</td>
                  <td>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.action}
                        onClick={() => setEditing(field)}
                      >
                        Изменить
                      </button>
                      {!field.builtIn && (
                        <button
                          type="button"
                          className={`${styles.action} ${styles.danger}`}
                          onClick={() => void handleDelete(field)}
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating && <FilterFieldModal onClose={() => setCreating(false)} />}
      {editing && <FilterFieldModal field={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}