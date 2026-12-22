import type { OrderStatus } from '@/types/order';

export interface OrderStatusStep {
  status: Exclude<OrderStatus, 'cancelado'>;
  label: string;
  description: string;
}

/** Etapas da linha do tempo, na ordem em que acontecem. */
export const ORDER_STATUS_STEPS: readonly OrderStatusStep[] = [
  {
    status: 'aguardando_autorizacao',
    label: 'Aguardando autorização',
    description: 'Recebemos seu pedido e estamos conferindo as informações.',
  },
  {
    status: 'autorizado',
    label: 'Pedido autorizado',
    description: 'A loja confirmou o seu pedido.',
  },
  {
    status: 'em_preparacao',
    label: 'Em preparação',
    description: 'Nossa cozinha já está preparando o seu pedido.',
  },
  {
    status: 'saiu_entrega',
    label: 'Saiu para entrega',
    description: 'O entregador está a caminho do seu endereço.',
  },
  {
    status: 'concluido',
    label: 'Pedido concluído',
    description: 'Pedido entregue. Bom apetite!',
  },
];

export const CANCELLED_LABEL = 'Pedido cancelado';
export const CANCELLED_DESCRIPTION =
  'Este pedido foi cancelado. Se tiver alguma dúvida, fale com a loja pelo WhatsApp.';