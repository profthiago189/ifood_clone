/** Formato mínimo de um erro do Supabase Auth (evita depender de classes internas da biblioteca). */
interface AuthErrorLike {
  message?: string;
  code?: string;
  name?: string;
  status?: number;
}

const DEFAULT_MESSAGE = 'Não foi possível concluir agora. Tente novamente em instantes.';

/** Traduz erros do Supabase Auth para mensagens amigáveis em português. */
export function translateAuthError(error: AuthErrorLike): string {
  const code = (error.code ?? '').toLowerCase();
  const message = (error.message ?? '').toLowerCase();
  const has = (...parts: string[]) => parts.some((part) => message.includes(part));

  if (
    error.name === 'AuthRetryableFetchError' ||
    has('network request failed', 'failed to fetch', 'network error', 'timeout', 'timed out')
  ) {
    return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
  }

  if (code === 'invalid_credentials' || has('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (code === 'email_not_confirmed' || has('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. Procure a mensagem de confirmação na sua caixa de entrada (e no spam).';
  }
  if (code === 'user_already_exists' || code === 'email_exists' || has('already registered', 'already been registered')) {
    return 'Este e-mail já está cadastrado. Tente entrar.';
  }
  if (code === 'weak_password' || has('password should be at least', 'weak password')) {
    return 'Senha muito fraca. Use pelo menos 6 caracteres, misturando letras e números.';
  }
  if (code === 'email_address_invalid' || has('invalid email', 'unable to validate email')) {
    return 'Digite um e-mail válido.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    has('rate limit', 'too many requests', 'for security purposes')
  ) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente de novo.';
  }
  if (code === 'signup_disabled' || has('signups not allowed')) {
    return 'Novos cadastros estão desativados no momento.';
  }
  if (code === 'user_banned') {
    return 'Esta conta está bloqueada. Entre em contato com a loja.';
  }

  return DEFAULT_MESSAGE;
}