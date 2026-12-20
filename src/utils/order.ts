import type { PaymentMethod, VerifiedOrder } from '@/types/order';
import { formatCurrency } from '@/utils/format';

export const paymentLabels: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  cash: 'Dinheiro',
};

/** Dados que não vêm do servidor (não envolvem valores em dinheiro do pedido). */
export interface OrderMessageDetails {
  customerName: string;
  customerAddress: string;
  paymentMethod: PaymentMethod;
  /** Valor da nota para troco (somente dinheiro). */
  changeFor?: number;
}

/**
 * Monta a mensagem do WhatsApp usando EXCLUSIVAMENTE o pedido devolvido pelo servidor
 * (itens, subtotal, taxa de entrega, total e código de verificação). Nenhum valor do carrinho local entra aqui.
 */
export function buildOrderMessage(order: VerifiedOrder, details: OrderMessageDetails): string {
  const itemLines = order.items.flatMap((item) => {
    const lines = [`- ${item.quantity}x ${item.name}`];

    if (item.options.length > 0) {
      lines.push(`   + ${item.options.map((option) => option.name).join(', ')}`);
    }
    if (item.notes) {
      lines.push(`   Obs.: ${item.notes}`);
    }

    return lines;
  });

  const paymentText =
    details.paymentMethod === 'cash' && details.changeFor !== undefined
      ? `${paymentLabels.cash} (troco para ${formatCurrency(details.changeFor)})`
      : paymentLabels[details.paymentMethod];

  return [
    'Olá! Gostaria de fazer um pedido:',
    ...itemLines,
    `Subtotal: ${formatCurrency(order.subtotal)}`,
    `Entrega: ${formatCurrency(order.delivery_fee)}`,
    `Total: ${formatCurrency(order.total)}`,
    '',
    `Cliente: ${details.customerName}`,
    `Endereço: ${details.customerAddress}`,
    `Pagamento: ${paymentText}`,
    '',
    `Código de verificação: #${order.verification_code}`,
  ].join('\n');
}

/** Link universal do WhatsApp: abre o app quando instalado e o WhatsApp Web caso contrário. */
export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}