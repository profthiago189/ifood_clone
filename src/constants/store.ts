import type { Store } from '@/types/catalog';

/** Dados da loja (fixos por enquanto). Podem virar uma tabela no Supabase numa próxima etapa. */
export const store: Store = {
  id: 'store-1',
  name: 'Casa do Sabor',
  rating: 4.8,
  deliveryTime: { minMinutes: 30, maxMinutes: 45 },
  deliveryFee: 5.99,
  minimumOrder: 20,
};