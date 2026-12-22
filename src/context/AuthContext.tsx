import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import { translateAuthError } from '@/utils/authErrors';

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
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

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
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      // Nome e telefone ficam no perfil do usuário (user_metadata).
      options: { data: { name: name.trim(), phone: telefone.replace(/\D/g, '') } },
    });
    if (error) throw new Error(translateAuthError(error));

    // Com a confirmação de e-mail ligada, o Supabase não acusa e-mail repetido: devolve um usuário
    // "vazio" (sem identities). Detectamos isso para avisar o cliente.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('Este e-mail já está cadastrado. Tente entrar.');
    }

    return { needsEmailConfirmation: data.session === null };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(translateAuthError(error));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ session, user: session?.user ?? null, loading, signIn, signUp, signOut }),
    [session, loading, signIn, signUp, signOut]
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