import { Link, Navigate } from 'react-router-dom';
import { useCan } from '@/entities/session';
import { FiltersPanel } from '@/features/manage-filters';
import { Header } from '@/widgets/header';
import styles from './AdminFiltersPage.module.css';

export function AdminFiltersPage() {
  const canManageUsers = useCan('manageUsers');

  if (!canManageUsers) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.main}>
        <Link to="/" className={styles.back}>
          ← К карточкам
        </Link>
        <FiltersPanel />
      </main>
    </div>
  );
}