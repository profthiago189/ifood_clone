export type PaymentMethod = 'pix' | 'credit_card' | 'cash';

/** Etapas do pedido (mesmos valores da constraint orders_status_check no banco). */
export type OrderStatus =
  | 'aguardando_autorizacao'
  | 'autorizado'
  | 'em_preparacao'
  | 'saiu_entrega'
  | 'concluido'
  | 'cancelado';

/** Dados de entrega digitados pelo cliente no formulário. */
export interface DeliveryInfo {
  customerName: string;
  street: string;
  number: string;
  neighborhood: string;
  /** Opcional (apto, bloco, ponto de referência). */
  complement: string;
}

/* ------------------------------ Enviado ao servidor (sem preços) ------------------------------ */

/** Opção escolhida, identificada só por ids: o preço é buscado no banco pela função RPC. */
export interface CreateOrderOptionInput {
  group_id: string;
  option_id: string;
}

/** Linha do pedido enviada à RPC: produto e quantidade (+ ids de opções e observação). Nunca preços. */
export interface CreateOrderItemInput {
  product_id: string;
  quantity: number;
  options?: CreateOrderOptionInput[];
  notes?: string;
}

export interface CreateOrderInput {
  customerName: string;
  customerAddress: string;
  paymentMethod: PaymentMethod;
  items: CreateOrderItemInput[];
  /** Valor da nota para troco (somente dinheiro). O servidor confere se cobre o total. */
  changeFor?: number;
}

/* ------------------------------ Retorno oficial do servidor ------------------------------ */

export interface VerifiedOrderOption {
  group_id: string;
  group_title: string;
  option_id: string;
  name: string;
  price: number;
}

export interface VerifiedOrderItem {
  product_id: string;
  name: string;
  quantity: number;
  base_price: number;
  options: VerifiedOrderOption[];
  /** Preço unitário real, já com adicionais. */
  unit_price: number;
  notes: string | null;
  /** unit_price * quantity, calculado pelo servidor. */
  subtotal: number;
}

export interface VerifiedOrder {
  /** Id do pedido na tabela orders (usado para acompanhar o status). */
  order_id: string;
  status: OrderStatus;
  /** Ex.: "PED-8F3A9C21". */
  verification_code: string;
  items: VerifiedOrderItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  created_at: string;
}

/* ------------------------------ Pedido como está gravado na tabela orders ------------------------------ */

export interface OrderRecord {
  id: string;
  verification_code: string;
  customer_name: string;
  customer_address: string;
  payment_method: PaymentMethod;
  items: VerifiedOrderItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  change_for: number | null;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

/** Dados enxutos de um pedido para listas e para o card de "pedido em aberto". */
export interface OrderSummary {
  id: string;
  verification_code: string;
  status: OrderStatus;
  total: number;
  created_at: string;
}