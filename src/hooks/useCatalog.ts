import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { fetchCatalog } from '@/services/catalogService';
import type { Category, Product } from '@/types/catalog';

/**
 * Estado do catálogo compartilhado entre telas.
 *
 * Fica num pequeno store de módulo (lido com `useSyncExternalStore`) para que a Home e a tela de produto
 * usem os mesmos dados: abrir um produto não dispara nova busca nem novo "carregando".
 */
interface CatalogState {
  categories: Category[];
  products: Product[];
  /** Carregamento inicial (ou "tentar novamente"): exibe o indicador de tela cheia. */
  loading: boolean;
  /** Atualização via pull-to-refresh: mantém a lista na tela. */
  refreshing: boolean;
  error: string | null;
  /** Já houve ao menos um carregamento bem-sucedido. */
  hasLoaded: boolean;
}

let state: CatalogState = {
  categories: [],
  products: [],
  loading: true,
  refreshing: false,
  error: null,
  hasLoaded: false,
};

const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function setState(patch: Partial<CatalogState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

async function loadCatalog(mode: 'initial' | 'refresh'): Promise<void> {
  // Evita requisições duplicadas (ex.: duas telas montando ao mesmo tempo).
  if (inFlight) return inFlight;

  setState(mode === 'refresh' ? { refreshing: true, error: null } : { loading: true, error: null });

  inFlight = (async () => {
    try {
      const { categories, products } = await fetchCatalog();
      setState({ categories, products, hasLoaded: true });
    } catch (error) {
      console.warn('[useCatalog] Falha ao carregar o cardápio:', error);
      setState({ error: 'Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.' });
    } finally {
      setState({ loading: false, refreshing: false });
      inFlight = null;
    }
  })();

  return inFlight;
}

export interface UseCatalogResult extends CatalogState {
  /** Pull-to-refresh: recarrega mantendo os dados atuais na tela. */
  refresh: () => Promise<void>;
  /** Recarrega mostrando o indicador de carregamento (botão "Tentar novamente"). */
  retry: () => Promise<void>;
  getProductById: (id: string | undefined) => Product | undefined;
}

export function useCatalog(): UseCatalogResult {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Primeira tela que usa o hook dispara a busca; as demais reaproveitam o resultado.
  useEffect(() => {
    if (!state.hasLoaded && !inFlight) {
      void loadCatalog('initial');
    }
  }, []);

  const refresh = useCallback(() => loadCatalog('refresh'), []);
  const retry = useCallback(() => loadCatalog('initial'), []);

  const getProductById = useCallback(
    (id: string | undefined) => (id ? snapshot.products.find((product) => product.id === id) : undefined),
    [snapshot.products]
  );

  return { ...snapshot, refresh, retry, getProductById };
}