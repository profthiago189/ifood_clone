import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { fetchOpenOrder } from '@/services/orderService';
import type { OrderSummary } from '@/types/order';

export interface UseOpenOrderResult {
  /** Pedido em aberto do cliente (ou null). */
  openOrder: OrderSummary | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Consulta a tabela `orders` por um pedido em aberto do cliente logado. Recarrega sempre que a tela
 * volta ao foco e também quando o Realtime avisa que algum pedido do cliente mudou (ex.: foi concluído).
 */
export function useOpenOrder(userId: string | undefined): UseOpenOrderResult {
  const [openOrder, setOpenOrder] = useState<OrderSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(
    async (showLoading: boolean) => {
      if (!userId) {
        setOpenOrder(null);
        setLoading(false);
        return;
      }

      if (showLoading) setLoading(true);
      try {
        const order = await fetchOpenOrder(userId);
        if (mountedRef.current) setOpenOrder(order);
      } catch {
        // O card é um extra: se a consulta falhar, o menu continua funcionando sem ele.
        if (mountedRef.current && showLoading) setOpenOrder(null);
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [userId]
  );

  useFocusEffect(
    useCallback(() => {
      void load(true);
    }, [load])
  );

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`open-order-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${userId}` },
        () => {
          void load(false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, load]);

  const refresh = useCallback(() => load(false), [load]);

  return { openOrder, loading, refresh };
}