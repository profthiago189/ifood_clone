import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { fetchOrderById, OrderError, parseOrderRecord } from '@/services/orderService';
import type { OrderRecord } from '@/types/order';
import { parseTimestamp } from '@/utils/format';

type LoadMode = 'initial' | 'refresh' | 'silent';

export interface UseOrderTrackingResult {
  order: OrderRecord | null;
  /** Carregamento inicial (inclui a espera pela sessão do cliente). */
  loading: boolean;
  /** Pull-to-refresh em andamento. */
  refreshing: boolean;
  error: string | null;
  /** Não há cliente logado: não dá para ler o pedido. */
  requiresLogin: boolean;
  /** O pedido não existe ou pertence a outra conta. */
  notFound: boolean;
  /** Verdadeiro enquanto a inscrição no Realtime está ativa. */
  isLive: boolean;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
}

/**
 * Carrega o pedido e o mantém atualizado ao vivo: assina as mudanças da tabela `orders` filtrando pelo id
 * (Supabase Realtime). Quando você altera o `status` no painel, a tela do cliente atualiza sozinha.
 * O Realtime respeita o RLS, então só chegam eventos de pedidos do próprio cliente.
 */
export function useOrderTracking(orderId: string | undefined): UseOrderTrackingResult {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  /** Aplica um registro sem deixar uma resposta antiga sobrescrever uma atualização mais nova. */
  const applyRecord = useCallback((record: OrderRecord) => {
    setOrder((current) =>
      current && parseTimestamp(current.updated_at) > parseTimestamp(record.updated_at) ? current : record
    );
  }, []);

  const load = useCallback(
    async (mode: LoadMode) => {
      if (!orderId) return;

      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);

      try {
        const record = await fetchOrderById(orderId);
        if (!mountedRef.current) return;

        if (record) applyRecord(record);
        else setOrder(null);
        setError(null);
      } catch (loadError) {
        if (!mountedRef.current) return;
        // Atualizações silenciosas (reconexão/voltar ao app) não devem apagar o que já está na tela.
        if (mode !== 'silent') {
          setError(loadError instanceof OrderError ? loadError.message : 'Não foi possível carregar o pedido.');
        }
      } finally {
        if (mountedRef.current) {
          if (mode === 'initial') setLoading(false);
          if (mode === 'refresh') setRefreshing(false);
        }
      }
    },
    [orderId, applyRecord]
  );

  // Carga inicial (só depois de a sessão do cliente ser restaurada).
  useEffect(() => {
    if (authLoading) return;
    if (!userId || !orderId) {
      setLoading(false);
      return;
    }
    void load('initial');
  }, [authLoading, userId, orderId, load]);

  // Inscrição no Realtime: um canal por pedido, filtrado pelo id.
  useEffect(() => {
    if (authLoading || !userId || !orderId) return;

    const channel = supabase
      .channel(`order-tracking-${orderId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        (payload) => {
          const record = parseOrderRecord(payload.new);
          if (record) {
            applyRecord(record);
          } else {
            // Payload incompleto/inesperado: busca a versão oficial do pedido.
            void load('silent');
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsLive(true);
          // Cobre mudanças ocorridas entre a carga inicial e a inscrição (ou durante uma reconexão).
          void load('silent');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setIsLive(false);
        }
      });

    return () => {
      setIsLive(false);
      void supabase.removeChannel(channel);
    };
  }, [authLoading, userId, orderId, applyRecord, load]);

  // Ao voltar para o app (ex.: depois do WhatsApp) o socket pode ter caído: confere o status de novo.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load('silent');
    });
    return () => subscription.remove();
  }, [load]);

  const refresh = useCallback(() => load('refresh'), [load]);
  const retry = useCallback(() => load('initial'), [load]);

  const requiresLogin = !authLoading && !userId;
  const isLoading = authLoading || (loading && !requiresLogin);

  return {
    order,
    loading: isLoading,
    refreshing,
    error,
    requiresLogin,
    notFound: !isLoading && !requiresLogin && !error && order === null,
    isLive,
    refresh,
    retry,
  };
}