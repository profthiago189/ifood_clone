import { supabase } from '@/lib/supabase';
import type {
  CreateOrderInput,
  OrderRecord,
  OrderStatus,
  OrderSummary,
  PaymentMethod,
  VerifiedOrder,
  VerifiedOrderItem,
  VerifiedOrderOption,
} from '@/types/order';

/**
 * - `network`: sem internet / servidor inacessível (vale tentar de novo).
 * - `rejected`: o servidor recusou o pedido por uma regra de negócio (ex.: produto indisponível,
 *   pedido mínimo, opção obrigatória). A mensagem vem da própria função SQL.
 * - `unauthenticated`: não há usuário logado (ou a sessão expirou); é preciso entrar de novo.
 * - `unexpected`: qualquer outra falha (função ausente, resposta inesperada etc.).
 */
export type OrderErrorKind = 'network' | 'rejected' | 'unauthenticated' | 'unexpected';

export class OrderError extends Error {
  readonly kind: OrderErrorKind;

  constructor(kind: OrderErrorKind, message: string) {
    super(message);
    this.name = 'OrderError';
    this.kind = kind;
    Object.setPrototypeOf(this, OrderError.prototype);
  }
}

const NETWORK_MESSAGE =
  'Não foi possível falar com o servidor. Verifique sua conexão com a internet e tente novamente.';
const UNEXPECTED_MESSAGE = 'Não foi possível registrar seu pedido agora. Tente novamente em instantes.';
const NETWORK_PATTERN = /network|fetch|timeout|timed out|offline|internet|connection|aborted/i;

/** SQLSTATE das exceções levantadas com `raise exception` dentro da função create_verified_order. */
const BUSINESS_RULE_SQLSTATE = 'P0001';

const UNAUTHENTICATED_MESSAGE = 'Sua sessão não está ativa. Entre na sua conta para finalizar o pedido.';
/** SQLSTATE levantado pela função quando auth.uid() é nulo ('Usuário não autenticado'). */
const UNAUTHENTICATED_SQLSTATE = '28000';

function classifyError(error: { code?: string; message?: string }): OrderError {
  const message = error.message ?? '';

  // Sem login: a função recusa (28000) ou o papel anônimo nem tem permissão de executá-la (42501).
  if (
    error.code === UNAUTHENTICATED_SQLSTATE ||
    (error.code === '42501' && /create_verified_order/i.test(message))
  ) {
    return new OrderError('unauthenticated', UNAUTHENTICATED_MESSAGE);
  }

  if (error.code === BUSINESS_RULE_SQLSTATE && message.length > 0) {
    return new OrderError('rejected', message);
  }
  // Falhas de rede chegam sem `code` (não vieram do Postgres).
  if (!error.code && NETWORK_PATTERN.test(message)) {
    return new OrderError('network', NETWORK_MESSAGE);
  }

  console.warn('[orderService] Erro inesperado na RPC create_verified_order:', error);
  return new OrderError('unexpected', UNEXPECTED_MESSAGE);
}

/* ------------------------------ Validação da resposta do servidor ------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function parseOption(raw: unknown): VerifiedOrderOption | null {
  if (!isRecord(raw) || typeof raw.name !== 'string') return null;
  const price = toNumber(raw.price);
  if (price === null) return null;

  return {
    group_id: String(raw.group_id ?? ''),
    group_title: String(raw.group_title ?? ''),
    option_id: String(raw.option_id ?? ''),
    name: raw.name,
    price,
  };
}

function parseItem(raw: unknown): VerifiedOrderItem | null {
  if (!isRecord(raw) || typeof raw.name !== 'string') return null;

  const quantity = toNumber(raw.quantity);
  const basePrice = toNumber(raw.base_price);
  const unitPrice = toNumber(raw.unit_price);
  const subtotal = toNumber(raw.subtotal);
  if (quantity === null || basePrice === null || unitPrice === null || subtotal === null) return null;

  const rawOptions = Array.isArray(raw.options) ? raw.options : [];
  const options = rawOptions.map(parseOption);
  if (options.some((option) => option === null)) return null;

  return {
    product_id: String(raw.product_id ?? ''),
    name: raw.name,
    quantity,
    base_price: basePrice,
    options: options as VerifiedOrderOption[],
    unit_price: unitPrice,
    notes: typeof raw.notes === 'string' && raw.notes.length > 0 ? raw.notes : null,
    subtotal,
  };
}

/** Garante que a resposta tem o formato esperado antes de usá-la para montar a mensagem. */
function parseVerifiedOrder(data: unknown): VerifiedOrder {
  if (
    !isRecord(data) ||
    typeof data.order_id !== 'string' ||
    typeof data.verification_code !== 'string' ||
    !Array.isArray(data.items)
  ) {
    throw new OrderError('unexpected', UNEXPECTED_MESSAGE);
  }

  const items = data.items.map(parseItem);
  const subtotal = toNumber(data.subtotal);
  const deliveryFee = toNumber(data.delivery_fee);
  const total = toNumber(data.total);

  if (
    items.length === 0 ||
    items.some((item) => item === null) ||
    subtotal === null ||
    deliveryFee === null ||
    total === null
  ) {
    console.warn('[orderService] Resposta inesperada de create_verified_order:', data);
    throw new OrderError('unexpected', UNEXPECTED_MESSAGE);
  }

  return {
    order_id: data.order_id,
    status: isOrderStatus(data.status) ? data.status : 'aguardando_autorizacao',
    verification_code: data.verification_code,
    items: items as VerifiedOrderItem[],
    subtotal,
    delivery_fee: deliveryFee,
    total,
    created_at: typeof data.created_at === 'string' ? data.created_at : '',
  };
}

/**
 * Registra o pedido no Supabase. Só ids e quantidades vão para o servidor; subtotal, taxa, total
 * e código de verificação voltam calculados por ele.
 */
export async function createVerifiedOrder(input: CreateOrderInput): Promise<VerifiedOrder> {
  let response;

  try {
    response = await supabase.rpc('create_verified_order', {
      p_customer_name: input.customerName,
      p_customer_address: input.customerAddress,
      p_payment_method: input.paymentMethod,
      p_items: input.items,
      p_change_for: input.changeFor ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    throw NETWORK_PATTERN.test(message)
      ? new OrderError('network', NETWORK_MESSAGE)
      : new OrderError('unexpected', UNEXPECTED_MESSAGE);
  }

  if (response.error) {
    throw classifyError(response.error);
  }

  return parseVerifiedOrder(response.data);
}

/* ------------------------------ Acompanhamento: leitura do pedido ------------------------------ */

const ORDER_STATUSES: readonly OrderStatus[] = [
  'aguardando_autorizacao',
  'autorizado',
  'em_preparacao',
  'saiu_entrega',
  'concluido',
  'cancelado',
];
const PAYMENT_METHODS: readonly PaymentMethod[] = ['pix', 'credit_card', 'cash'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** O jsonb pode chegar já como objeto (API) ou como texto (payload do Realtime, dependendo da versão). */
function parseJsonIfString(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Converte uma linha da tabela orders (vinda da API ou de um evento do Realtime) em `OrderRecord`.
 * Retorna null se algo essencial estiver ausente ou inválido.
 */
export function parseOrderRecord(raw: unknown): OrderRecord | null {
  if (!isRecord(raw)) return null;

  const rawItems = parseJsonIfString(raw.items);
  const subtotal = toNumber(raw.subtotal);
  const deliveryFee = toNumber(raw.delivery_fee);
  const total = toNumber(raw.total);

  if (
    typeof raw.id !== 'string' ||
    typeof raw.verification_code !== 'string' ||
    typeof raw.customer_name !== 'string' ||
    typeof raw.customer_address !== 'string' ||
    typeof raw.created_at !== 'string' ||
    !isOrderStatus(raw.status) ||
    typeof raw.payment_method !== 'string' ||
    !(PAYMENT_METHODS as readonly string[]).includes(raw.payment_method) ||
    !Array.isArray(rawItems) ||
    subtotal === null ||
    deliveryFee === null ||
    total === null
  ) {
    return null;
  }

  const items = rawItems.map(parseItem);
  if (items.length === 0 || items.some((item) => item === null)) return null;

  return {
    id: raw.id,
    verification_code: raw.verification_code,
    customer_name: raw.customer_name,
    customer_address: raw.customer_address,
    payment_method: raw.payment_method as PaymentMethod,
    items: items as VerifiedOrderItem[],
    subtotal,
    delivery_fee: deliveryFee,
    total,
    change_for: raw.change_for === null || raw.change_for === undefined ? null : toNumber(raw.change_for),
    status: raw.status,
    created_at: raw.created_at,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : raw.created_at,
  };
}

/**
 * Busca um pedido pelo id. O RLS garante que só pedidos do próprio cliente são devolvidos:
 * retorna null se não existir ou se pertencer a outra pessoa.
 */
export async function fetchOrderById(orderId: string): Promise<OrderRecord | null> {
  if (!UUID_PATTERN.test(orderId)) return null;

  let response;
  try {
    response = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    throw NETWORK_PATTERN.test(message)
      ? new OrderError('network', NETWORK_MESSAGE)
      : new OrderError('unexpected', UNEXPECTED_MESSAGE);
  }

  if (response.error) throw classifyError(response.error);
  if (!response.data) return null;

  const record = parseOrderRecord(response.data);
  if (!record) {
    console.warn('[orderService] Pedido com formato inesperado:', response.data);
    throw new OrderError('unexpected', UNEXPECTED_MESSAGE);
  }
  return record;
}

/* ------------------------------ Conta: pedido em aberto e histórico ------------------------------ */

const SUMMARY_COLUMNS = 'id, verification_code, status, total, created_at';

function parseOrderSummary(raw: unknown): OrderSummary | null {
  if (!isRecord(raw)) return null;
  const total = toNumber(raw.total);

  if (
    typeof raw.id !== 'string' ||
    typeof raw.verification_code !== 'string' ||
    typeof raw.created_at !== 'string' ||
    !isOrderStatus(raw.status) ||
    total === null
  ) {
    return null;
  }

  return {
    id: raw.id,
    verification_code: raw.verification_code,
    status: raw.status,
    total,
    created_at: raw.created_at,
  };
}

function rethrowAsOrderError(error: unknown): never {
  if (error instanceof OrderError) throw error;
  const message = error instanceof Error ? error.message : '';
  throw NETWORK_PATTERN.test(message)
    ? new OrderError('network', NETWORK_MESSAGE)
    : new OrderError('unexpected', UNEXPECTED_MESSAGE);
}

/**
 * Pedido mais recente do cliente que ainda está em aberto (status diferente de 'concluido' e 'cancelado').
 * Retorna null se não houver nenhum.
 */
export async function fetchOpenOrder(userId: string): Promise<OrderSummary | null> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(SUMMARY_COLUMNS)
      .eq('user_id', userId)
      .not('status', 'in', '(concluido,cancelado)')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw classifyError(error);
    return data ? parseOrderSummary(data) : null;
  } catch (error) {
    return rethrowAsOrderError(error);
  }
}

/** Histórico do cliente, do pedido mais recente para o mais antigo. */
export async function fetchOrderHistory(userId: string, limit = 50): Promise<OrderSummary[]> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(SUMMARY_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw classifyError(error);

    return (data ?? []).flatMap((row) => {
      const summary = parseOrderSummary(row);
      return summary ? [summary] : [];
    });
  } catch (error) {
    return rethrowAsOrderError(error);
  }
}