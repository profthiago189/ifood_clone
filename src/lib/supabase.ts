import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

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
  auth: {
    // A sessão fica salva no AsyncStorage: o cliente continua logado ao fechar e reabrir o app.
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    // Não há login por link/redirecionamento dentro do app.
    detectSessionInUrl: false,
  },
});

/**
 * Renova o token automaticamente só enquanto o app está em primeiro plano
 * (evita requisições em segundo plano e garante um token válido ao voltar para o app).
 */
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}