import { useCallback, useRef, useState } from 'react';

import { createVerifiedOrder } from '@/services/orderService';
import type { CreateOrderInput, VerifiedOrder } from '@/types/order';

export interface UseCheckoutResult {
  /** Verdadeiro do clique até o fim do envio (registro do pedido + abertura do WhatsApp). */
  isSubmitting: boolean;
  /**
   * Registra o pedido no servidor e, só se der certo, chama `onCreated` com o pedido oficial
   * (é aqui que o WhatsApp é aberto). Falhas do servidor são lançadas como `OrderError`.
   * Chamadas feitas enquanto outro envio está em andamento são ignoradas (evita clique duplo).
   */
  submitOrder: (input: CreateOrderInput, onCreated: (order: VerifiedOrder) => Promise<void>) => Promise<void>;
}

export function useCheckout(): UseCheckoutResult {
  const [isSubmitting, setIsSubmitting] = useState(false);
  // O state só atualiza na próxima renderização; a ref bloqueia dois toques seguidos imediatamente.
  const lockRef = useRef(false);

  const submitOrder = useCallback<UseCheckoutResult['submitOrder']>(async (input, onCreated) => {
    if (lockRef.current) return;

    lockRef.current = true;
    setIsSubmitting(true);

    try {
      const order = await createVerifiedOrder(input);
      await onCreated(order);
    } finally {
      lockRef.current = false;
      setIsSubmitting(false);
    }
  }, []);

  return { isSubmitting, submitOrder };
}