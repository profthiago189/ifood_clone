import type { CartItem } from '@/types/catalog';

export type PaymentMethod = 'pix' | 'credit_card' | 'cash';

/** Dados de entrega informados pelo cliente. */
export interface DeliveryInfo {
  customerName: string;
  street: string;
  number: string;
  neighborhood: string;
  /** Opcional (apto, bloco, ponto de referência). */
  complement: string;
}

/** Pedido pronto para ser convertido em mensagem. */
export interface Order {
  items: CartItem[];
  delivery: DeliveryInfo;
  paymentMethod: PaymentMethod;
  /** Valor da nota para o qual o cliente precisa de troco (somente pagamento em dinheiro). */
  changeFor?: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
}