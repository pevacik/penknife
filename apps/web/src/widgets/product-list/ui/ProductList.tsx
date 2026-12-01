import { useEffect, useLayoutEffect, useRef } from 'react';
import { ProductCard, useProductStore } from '@/entities/product';
import type { CountryFilter, ProductListParams } from '@/entities/product';
import { useFilterFieldsStore } from '@/entities/filter';
import type { CustomFilters } from '@/entities/filter';
import { useAuthStore } from '@/entities/session';
import { useFilterStore } from '@/features/product-filters';
import { useSearchStore } from '@/features/search-products';
import { CartToggleButton } from '@/features/cart';
import { saveHomeScroll, takeHomeScroll } from '@/shared/lib/scroll';
import styles from './ProductList.module.css';

function paramsKey(params: ProductListParams): string {
  return JSON.stringify({
    query: params.query ?? '',
    country: params.country ?? 'all',
    circulation: params.circulation ?? '',
    maxBudget: params.maxBudget ?? '',
    make50: params.make50 ?? 'all',
    customFilters: params.customFilters ?? {},
  });
}

export function ProductList() {
  const products = useProductStore((state) => state.products);
  const total = useProductStore((state) => state.total);
  const page = useProductStore((state) => state.page);
  const loading = useProductStore((state) => state.loading);
  const loadingMore = useProductStore((state) => state.loadingMore);
  const error = useProductStore((state) => state.error);
  const hasMore = useProductStore((state) => state.hasMore);
  const currentParams = useProductStore((state) => state.currentParams);
  const loadedForUserId = useProductStore((state) => state.loadedForUserId);
  const loadProducts = useProductStore((state) => state.loadProducts);
  const loadMore = useProductStore((state) => state.loadMore);
  const currentUserId = useAuthStore((state) => state.user?.id);

  const query = useSearchStore((state) => state.query);
  const filterValues = useFilterStore((state) => state.values);
  const filterFields = useFilterFieldsStore((state) => state.fields);
  const loadFilters = useFilterFieldsStore((state) => state.load);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const pendingScroll = useRef<ReturnType<typeof takeHomeScroll>>(null);
  const pendingReady = useRef(false);

  useEffect(() => {
    void loadFilters();
  }, [loadFilters]);

  const activeKeys = new Set(filterFields.filter((field) => field.active).map((field) => field.key));
  const country: CountryFilter =
    activeKeys.has('country') && typeof filterValues.country === 'string'
      ? (filterValues.country as CountryFilter)
      : 'all';
  const circulation =
    activeKeys.has('circulation') && typeof filterValues.circulation === 'string'
      ? filterValues.circulation
      : '';
  const maxBudget =
    activeKeys.has('maxBudget') && typeof filterValues.maxBudget === 'string'
      ? filterValues.maxBudget
      : '';
  const make50 = activeKeys.has('make50') && filterValues.make50 === true ? 'yes' : 'all';

  const customFilters: CustomFilters = {};
  for (const field of filterFields) {
    if (field.builtIn || !field.active) {
      continue;
    }
    const value = filterValues[field.key];
    if (value === undefined || value === '' || value === false) {
      continue;
    }
    customFilters[field.key] = { value, kind: field.kind };
  }

  const params: ProductListParams = { query, country, circulation, maxBudget, make50, customFilters };
  const requestKey = paramsKey(params);
  const loadedKey = paramsKey(currentParams);
  const userMismatch = products.length > 0 && loadedForUserId !== currentUserId;
  const canReuse = products.length > 0 && !userMismatch && loadedKey === requestKey;

  useEffect(() => {
    if (canReuse) {
      return;
    }

    const timeout = setTimeout(() => {
      void loadProducts(params, currentUserId);
    }, 300);
    return () => clearTimeout(timeout);
  }, [requestKey, currentUserId, canReuse, loadProducts]);

  useLayoutEffect(() => {
    if (!pendingReady.current) {
      pendingScroll.current = takeHomeScroll();
      pendingReady.current = true;
    }

    const pending = pendingScroll.current;
    if (!pending || loading || userMismatch) {
      return;
    }

    if (loadingMore) {
      return;
    }

    if (error) {
      pendingScroll.current = null;
      return;
    }

    const card = pending.productId
      ? document.querySelector<HTMLElement>(`[data-product-id="${pending.productId}"]`)
      : null;

    if (card) {
      const cardTop = card.getBoundingClientRect().top + window.scrollY;
      const target = Math.max(0, cardTop + (pending.offset ?? 0));
      window.scrollTo({ top: target, left: 0, behavior: 'auto' });
      pendingScroll.current = null;
      return;
    }

    if (pending.productId && hasMore && page < pending.page) {
      void loadMore();
      return;
    }

    pendingScroll.current = null;
    window.scrollTo({ top: pending.scrollY, left: 0, behavior: 'auto' });
  }, [loading, loadingMore, products.length, page, hasMore, error, userMismatch, loadMore]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: '600px 0px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [products.length, hasMore, loadingMore]);

  const hasFilters = Boolean(
    query.trim() ||
      circulation ||
      maxBudget ||
      country !== 'all' ||
      make50 !== 'all' ||
      Object.keys(customFilters).length > 0,
  );

  const showLoading = loading || userMismatch;

  return (
    <section className={styles.section}>
      <div className={styles.meta}>{total} карточек</div>

      {showLoading ? (
        <div className={styles.state}>Загрузка…</div>
      ) : error ? (
        <div className={styles.state}>Ошибка: {error}</div>
      ) : products.length === 0 ? (
        <div className={styles.state}>
          {hasFilters ? 'Ничего не найдено.' : 'Карточек пока нет. Добавьте первую.'}
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                action={<CartToggleButton product={product} />}
                onNavigate={(element) => {
                  const rect = element.getBoundingClientRect();
                  const absoluteTop = rect.top + window.scrollY;
                  saveHomeScroll({
                    productId: product.id,
                    scrollY: window.scrollY,
                    page,
                    offset: window.scrollY - absoluteTop,
                  });
                }}
              />
            ))}
          </div>
          {loadingMore && <div className={styles.loading}>Загрузка…</div>}
          {!hasMore && <div className={styles.end}>Это все карточки</div>}
        </>
      )}

      <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
    </section>
  );
}


