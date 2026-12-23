import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import { ACCOUNT_EXISTS_MESSAGE, translateAuthError } from '@/utils/authErrors';

export interface SignUpResult {
  /**
   * Verdadeiro quando o projeto exige confirmação de e-mail: a conta foi criada, mas o cliente só
   * consegue entrar depois de clicar no link enviado por e-mail.
   */
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** Verdadeiro até o app terminar de ler a sessão salva no aparelho (evita "piscar" deslogado). */
  loading: boolean;
  /** Lança um `Error` com mensagem amigável em português quando falha. */
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, telefone: string, email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  /**
   * Recuperação de senha por código, em 3 passos (sem deep link):
   *  1. `resetPassword(email)`: o Supabase envia um e-mail com um código de 6 dígitos;
   *  2. `verifyResetCode(email, code)`: confere o código e abre uma sessão de recuperação;
   *  3. `updatePassword(newPassword)`: grava a nova senha (o cliente já fica logado).
   * Todas lançam um `Error` com mensagem amigável em português quando falham.
   */
  resetPassword: (email: string) => Promise<void>;
  verifyResetCode: (email: string, code: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Regra "1 conta por celular": consulta a RPC `is_phone_available` (só recebe os dígitos) antes do cadastro.
 * Se o celular já pertence a uma conta, o cadastro é bloqueado com a mensagem amigável.
 */
async function ensurePhoneIsAvailable(phoneDigits: string): Promise<void> {
  const { data, error } = await supabase.rpc('is_phone_available', { p_phone: phoneDigits });

  if (error) {
    if ((error.message ?? '').includes('PHONE_INVALID')) {
      throw new Error('Digite um celular válido com DDD.');
    }
    console.warn('[AuthContext] Falha ao verificar o celular (is_phone_available):', error);
    throw new Error(translateAuthError(error));
  }

  if (data === false) throw new Error(ACCOUNT_EXISTS_MESSAGE);
  if (data !== true) {
    console.warn('[AuthContext] Resposta inesperada de is_phone_available:', data);
    throw new Error('Não foi possível verificar seus dados agora. Tente novamente em instantes.');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // Recupera a sessão salva no AsyncStorage ao abrir o app.
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .catch((error) => {
        console.warn('[AuthContext] Falha ao ler a sessão salva:', error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Mantém o estado em sincronia com login, logout e renovação automática do token.
    // (Não chame outras funções do Supabase de dentro deste callback para evitar travamentos.)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback<AuthContextValue['signIn']>(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const signUp = useCallback<AuthContextValue['signUp']>(async (name, telefone, email, password) => {
    const phone = telefone.replace(/\D/g, '');

    // 1) Celular já cadastrado? Bloqueia antes de criar a conta.
    await ensurePhoneIsAvailable(phone);

    // 2) Cria a conta. `name` e `phone` (só dígitos) vão em options.data: o trigger do banco usa esses
    //    metadados para gravar o perfil em public.profiles.
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { name: name.trim().replace(/\s+/g, ' '), phone } },
    });
    if (error) throw new Error(translateAuthError(error));

    // Com a confirmação de e-mail ligada, o Supabase não acusa e-mail repetido: devolve um usuário
    // "vazio" (sem identities). Detectamos isso para avisar o cliente.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(ACCOUNT_EXISTS_MESSAGE);
    }

    return { needsEmailConfirmation: data.session === null };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const resetPassword = useCallback<AuthContextValue['resetPassword']>(async (email) => {
    // Sem `redirectTo`: o e-mail traz o código ({{ .Token }} no modelo) para ser digitado no app.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const verifyResetCode = useCallback<AuthContextValue['verifyResetCode']>(async (email, code) => {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.replace(/\D/g, ''),
      type: 'recovery',
    });
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const updatePassword = useCallback<AuthContextValue['updatePassword']>(async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn,
      signUp,
      signOut,
      resetPassword,
      verifyResetCode,
      updatePassword,
    }),
    [session, loading, signIn, signUp, signOut, resetPassword, verifyResetCode, updatePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um <AuthProvider>.');
  }
  return context;
}