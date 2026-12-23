import type { User } from '@supabase/supabase-js';

import { STORE_WHATSAPP_NUMBER } from '@/constants/config';
import { buildWhatsAppUrl } from '@/utils/order';

/** Nome do cliente: o informado no cadastro ou, na falta dele, a parte inicial do e-mail. */
export function getDisplayName(user: User): string {
  const registered = user.user_metadata?.name;
  if (typeof registered === 'string' && registered.trim().length > 0) return registered.trim();
  return user.email ? user.email.split('@')[0] : 'Cliente';
}

/** Primeira letra do nome, em maiúsculo (para o avatar). */
export function getInitial(user: User): string {
  return getDisplayName(user).charAt(0).toUpperCase() || '?';
}

/** Link do WhatsApp da loja com uma mensagem de suporte pronta (com ou sem cliente identificado). */
export function buildSupportUrl(user: User | null): string {
  const message = user
    ? [
        'Olá! Preciso de ajuda com o aplicativo.',
        '',
        `Nome: ${getDisplayName(user)}`,
        `E-mail: ${user.email ?? 'não informado'}`,
      ].join('\n')
    : 'Olá! Gostaria de tirar uma dúvida sobre o cardápio e os pedidos.';

  return buildWhatsAppUrl(STORE_WHATSAPP_NUMBER, message);
}