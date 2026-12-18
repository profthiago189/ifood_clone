import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

/**
 * Cliente Supabase compartilhado.
 *
 * As variáveis `EXPO_PUBLIC_*` são lidas do arquivo `.env` na raiz do projeto e embutidas no app em tempo
 * de build/bundle, por isso aqui só entram valores públicos (URL do projeto e chave publishable/anon).
 * Após alterar o `.env`, reinicie com `npx expo start -c`.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variáveis do Supabase ausentes. Defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  // O app só lê dados públicos, não há login: não precisa persistir sessão nem renovar tokens.
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});