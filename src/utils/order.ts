import type { Order, PaymentMethod } from '@/types/order';
import { formatCurrency } from '@/utils/format';

export const paymentLabels: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  cash: 'Dinheiro',
};

/**
 * Monta a mensagem do pedido usando a formatação do WhatsApp (*negrito*).
 * Os itens, adicionais e observações vêm exatamente como estão no carrinho.
 */
export function buildOrderMessage(order: Order, storeName: string): string {
  const { items, delivery, paymentMethod, changeFor, subtotal, deliveryFee, total } = order;

  const itemLines = items.flatMap((item) => {
    const lines = [`▪️ ${item.quantity}x ${item.product.name} — ${formatCurrency(item.totalPrice)}`];

    if (item.selectedOptions.length > 0) {
      const options = item.selectedOptions
        .map((option) => (option.price > 0 ? `${option.name} (+${formatCurrency(option.price)})` : option.name))
        .join(', ');
      lines.push(`   ➕ ${options}`);
    }

    if (item.notes) {
      lines.push(`   📝 Obs.: ${item.notes}`);
    }

    return lines;
  });

  const addressLines = [
    `${delivery.street}, ${delivery.number}`,
    `Bairro: ${delivery.neighborhood}`,
    ...(delivery.complement ? [`Complemento: ${delivery.complement}`] : []),
  ];

  const paymentLines = [`💳 *Pagamento:* ${paymentLabels[paymentMethod]}`];
  if (paymentMethod === 'cash') {
    paymentLines.push(
      changeFor !== undefined ? `💵 Troco para ${formatCurrency(changeFor)}` : '💵 Não precisa de troco'
    );
  }

  return [
    `🍽️ *NOVO PEDIDO — ${storeName}*`,
    '',
    `👤 *Cliente:* ${delivery.customerName}`,
    '',
    '🛒 *ITENS*',
    ...itemLines,
    '',
    '📍 *ENTREGA*',
    ...addressLines,
    '',
    ...paymentLines,
    '',
    '🧾 *RESUMO*',
    `Subtotal: ${formatCurrency(subtotal)}`,
    `Taxa de entrega: ${formatCurrency(deliveryFee)}`,
    `💰 *Total: ${formatCurrency(total)}*`,
  ].join('\n');
}

/** Link universal do WhatsApp: abre o app quando instalado e o WhatsApp Web caso contrário. */
export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}