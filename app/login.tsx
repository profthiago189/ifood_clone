import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { store } from '@/constants/store';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ACCOUNT_EXISTS_MESSAGE } from '@/utils/authErrors';
import { digitsOnly, formatPhoneBR } from '@/utils/format';

/** Tipo da instância do TextInput (nas versões recentes do RN ele não é mais uma classe). */
type TextInputHandle = ComponentRef<typeof TextInput>;

type Mode = 'signin' | 'signup' | 'recover';
/** Passos da recuperação de senha: e-mail → código de 6 dígitos → nova senha. */
type RecoverStep = 'email' | 'code' | 'password';

const RESET_CODE_LENGTH = 6;
type FieldName = 'name' | 'phone' | 'email' | 'password' | 'code';
type FieldErrors = Partial<Record<FieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
/** Tempo mínimo entre dois envios do código por e-mail (o Supabase também limita os envios). */
const RESET_COOLDOWN_SECONDS = 60;

interface FormValues {
  name: string;
  phone: string;
  email: string;
  password: string;
}

function validate(mode: Mode, values: FormValues): FieldErrors {
  const found: FieldErrors = {};

  if (mode === 'signup') {
    const name = values.name.trim();
    if (name.length === 0) found.name = 'Informe seu nome.';
    else if (name.length < 2) found.name = 'O nome precisa ter ao menos 2 letras.';

    const phoneDigits = digitsOnly(values.phone);
    if (phoneDigits.length === 0) found.phone = 'Informe seu telefone com DDD.';
    else if (phoneDigits.length < 10 || phoneDigits.length > 11) found.phone = 'Digite um telefone válido com DDD.';
  }

  const email = values.email.trim();
  if (email.length === 0) found.email = 'Informe seu e-mail.';
  else if (!EMAIL_PATTERN.test(email)) found.email = 'Digite um e-mail válido.';

  if (mode !== 'recover') {
    if (values.password.length === 0) found.password = 'Informe sua senha.';
    else if (mode === 'signup' && values.password.length < MIN_PASSWORD_LENGTH) {
      found.password = `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    }
  }

  return found;
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const { user, loading, signIn, signUp, resetPassword, verifyResetCode, updatePassword } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recoverStep, setRecoverStep] = useState<RecoverStep>('email');
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const phoneRef = useRef<TextInputHandle>(null);
  const emailRef = useRef<TextInputHandle>(null);
  const passwordRef = useRef<TextInputHandle>(null);
  const codeRef = useRef<TextInputHandle>(null);
  const hasLeft = useRef(false);

  const isSignUp = mode === 'signup';
  const isRecover = mode === 'recover';

  /** Volta para a tela anterior (carrinho ou onde o cliente estava); sem histórico, vai para a Home. */
  const leave = useCallback(() => {
    if (hasLeft.current) return;
    hasLeft.current = true;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  // Assim que existir um usuário logado (login, cadastro sem confirmação ou sessão salva), sai da tela.
  // Na recuperação de senha isso fica de fora: confirmar o código abre uma sessão, mas o cliente ainda
  // precisa digitar a nova senha antes de sair.
  useEffect(() => {
    if (!loading && user && !isRecover) leave();
  }, [loading, user, isRecover, leave]);

  // Contagem regressiva para reenviar o código.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const switchMode = (next: Mode) => {
    if (next === mode || isSubmitting) return;
    setMode(next);
    setErrors({});
    setFormError(null);
    setNotice(null);
    setRecoverStep('email');
    setCode('');
  };

  /** Seta do topo: na recuperação volta um passo; nos demais casos fecha a tela. */
  const handleHeaderBack = () => {
    if (isRecover && recoverStep === 'code') {
      backToEmailStep();
    } else if (isRecover) {
      switchMode('signin');
    } else {
      leave();
    }
  };

  const backToEmailStep = () => {
    if (isSubmitting) return;
    setRecoverStep('email');
    setCode('');
    setErrors({});
    setFormError(null);
    setNotice(null);
  };

  const clearFieldError = (field: FieldName) => {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  };

  /** Executa uma ação com o botão em "carregando" e mostra o erro (já amigável) no banner. */
  const runAction = async (action: () => Promise<void>) => {
    setIsSubmitting(true);
    try {
      await action();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Não foi possível concluir agora. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Pede o e-mail com o código. O Supabase não diz se o e-mail existe, então o aviso é neutro. */
  const sendCode = (isResend: boolean) =>
    runAction(async () => {
      await resetPassword(email);
      setCooldown(RESET_COOLDOWN_SECONDS);
      setCode('');
      setErrors({});
      setRecoverStep('code');
      setNotice(
        isResend
          ? 'Enviamos um novo código. O anterior deixou de valer.'
          : `Se ${email.trim().toLowerCase()} estiver cadastrado, enviamos um código de ${RESET_CODE_LENGTH} dígitos para esse e-mail. Confira também a caixa de spam.`
      );
    });

  const handleRecoverSubmit = async () => {
    if (recoverStep === 'email') {
      const found = validate('recover', { name, phone, email, password });
      setErrors(found);
      if (Object.keys(found).length > 0) return;
      await sendCode(false);
      return;
    }

    if (recoverStep === 'code') {
      if (code.length !== RESET_CODE_LENGTH) {
        setErrors({ code: `Digite os ${RESET_CODE_LENGTH} dígitos do código.` });
        return;
      }
      setErrors({});
      await runAction(async () => {
        await verifyResetCode(email, code);
        // Código aceito: o cliente passa a ter uma sessão de recuperação e só falta escolher a nova senha.
        setPassword('');
        setShowPassword(false);
        setRecoverStep('password');
      });
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrors({ password: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` });
      return;
    }
    setErrors({});
    await runAction(async () => {
      await updatePassword(password);
      Alert.alert('Senha alterada', 'Sua senha foi redefinida e você já está logado.');
      leave();
    });
  };

  const handleSubmit = async () => {
    if (submitDisabled) return;

    setFormError(null);
    setNotice(null);

    if (isRecover) {
      await handleRecoverSubmit();
      return;
    }

    const found = validate(mode, { name, phone, email, password });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    await runAction(async () => {
      if (isSignUp) {
        // A checagem do celular (is_phone_available) acontece dentro do signUp, antes de criar a conta.
        const result = await signUp(name, digitsOnly(phone), email, password);

        if (result.needsEmailConfirmation) {
          // Conta criada: o cliente precisa confirmar o e-mail antes de entrar.
          setMode('signin');
          setPassword('');
          setNotice(
            `Conta criada! Enviamos um link de confirmação para ${email.trim().toLowerCase()}. Confirme seu e-mail e depois entre.`
          );
        }
        // Sem confirmação exigida, a sessão já existe e o efeito acima fecha a tela.
      } else {
        await signIn(email, password);
        // A sessão é atualizada pelo AuthContext e o efeito acima fecha a tela.
      }
    });
  };

  // No passo do e-mail, o botão fica travado durante a contagem para não estourar o limite de envios.
  const blockedByCooldown = isRecover && recoverStep === 'email' && cooldown > 0;
  const submitDisabled = isSubmitting || blockedByCooldown;
  const submitLabel = isRecover
    ? recoverStep === 'email'
      ? cooldown > 0
        ? `Aguarde ${cooldown}s para reenviar`
        : 'Enviar código'
      : recoverStep === 'code'
        ? 'Verificar código'
        : 'Salvar nova senha'
    : isSignUp
      ? 'Criar conta'
      : 'Entrar';
  const accountExists = formError === ACCOUNT_EXISTS_MESSAGE;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Voltar: também serve para quem abriu a tela só para explorar */}
      <View style={styles.header}>
        <Pressable
          onPress={handleHeaderBack}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        {/* Marca */}
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Ionicons name="storefront" size={30} color={colors.background} />
          </View>
          <Text style={styles.storeName}>{store.name}</Text>
          <Text style={styles.subtitle}>
            {isRecover
              ? recoverStep === 'email'
                ? `Informe o e-mail da sua conta e enviaremos um código de ${RESET_CODE_LENGTH} dígitos.`
                : recoverStep === 'code'
                  ? `Digite o código de ${RESET_CODE_LENGTH} dígitos enviado para ${email.trim().toLowerCase()}.`
                  : 'Código confirmado! Escolha a sua nova senha.'
              : isSignUp
                ? 'Crie sua conta para fazer pedidos e acompanhar a entrega.'
                : 'Entre para finalizar e acompanhar seus pedidos.'}
          </Text>
        </View>

        {reason === 'checkout' && !isRecover ? (
          <Banner icon="bag-handle-outline" text="Entre ou crie sua conta para finalizar o pedido. Seus itens continuam no carrinho." />
        ) : null}

        {/* Alternância Entrar / Criar conta */}
        {isRecover ? (
          <Text style={styles.recoverTitle}>Recuperar senha</Text>
        ) : (
          <View style={styles.segmented} accessibilityRole="tablist">
            <Segment label="Entrar" active={!isSignUp} onPress={() => switchMode('signin')} />
            <Segment label="Criar conta" active={isSignUp} onPress={() => switchMode('signup')} />
          </View>
        )}

        {notice ? <Banner icon="checkmark-circle-outline" text={notice} /> : null}
        {formError ? <Banner icon="alert-circle-outline" text={formError} isError /> : null}
        {accountExists ? (
          <View style={styles.existsActions}>
            <Pressable
              onPress={() => switchMode('signin')}
              hitSlop={8}
              style={styles.existsAction}
              accessibilityRole="button"
              accessibilityLabel="Fazer login"
            >
              <Text style={styles.existsActionText}>Fazer login</Text>
            </Pressable>
            <Pressable
              onPress={() => switchMode('recover')}
              hitSlop={8}
              style={styles.existsAction}
              accessibilityRole="button"
              accessibilityLabel="Recuperar senha"
            >
              <Text style={styles.existsActionText}>Recuperar senha</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Formulário */}
        <View style={styles.form}>
          {isSignUp ? (
            <>
              <Input
                label="Nome"
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  clearFieldError('name');
                }}
                error={errors.name}
                placeholder="Como podemos te chamar?"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
                blurOnSubmit={false}
              />
              <Input
                label="Telefone (WhatsApp)"
                inputRef={phoneRef}
                value={phone}
                onChangeText={(text) => {
                  setPhone(formatPhoneBR(text));
                  clearFieldError('phone');
                }}
                error={errors.phone}
                placeholder="(21) 98765-4321"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={15}
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                blurOnSubmit={false}
              />
            </>
          ) : null}

          {!isRecover || recoverStep === 'email' ? (
            <Input
              label="E-mail"
              inputRef={emailRef}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                clearFieldError('email');
              }}
              error={errors.email}
              placeholder="voce@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType={isRecover ? 'send' : 'next'}
              onSubmitEditing={() => (isRecover ? handleSubmit() : passwordRef.current?.focus())}
              blurOnSubmit={isRecover}
            />
          ) : null}

          {isRecover && recoverStep === 'code' ? (
            <>
              <Input
                label={`Código de ${RESET_CODE_LENGTH} dígitos`}
                inputRef={codeRef}
                value={code}
                onChangeText={(text) => {
                  setCode(digitsOnly(text).slice(0, RESET_CODE_LENGTH));
                  clearFieldError('code');
                }}
                error={errors.code}
                hint="O código vale por tempo limitado. Veja também a caixa de spam."
                placeholder="000000"
                keyboardType="number-pad"
                maxLength={RESET_CODE_LENGTH}
                textContentType="oneTimeCode"
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />
              <View style={styles.codeActions}>
                <Pressable
                  onPress={() => sendCode(true)}
                  disabled={isSubmitting || cooldown > 0}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Reenviar código"
                >
                  <Text style={[styles.forgotText, (isSubmitting || cooldown > 0) && styles.linkDisabled]}>
                    {cooldown > 0 ? `Reenviar código em ${cooldown}s` : 'Reenviar código'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={backToEmailStep}
                  disabled={isSubmitting}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Usar outro e-mail"
                >
                  <Text style={styles.forgotText}>Usar outro e-mail</Text>
                </Pressable>
              </View>
            </>
          ) : null}


          {!isRecover || recoverStep === 'password' ? (
            <>
              <Input
                label={isRecover ? 'Nova senha' : 'Senha'}
                inputRef={passwordRef}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  clearFieldError('password');
                }}
                error={errors.password}
                hint={isSignUp || isRecover ? `Mínimo de ${MIN_PASSWORD_LENGTH} caracteres.` : undefined}
                placeholder={isRecover ? 'Crie uma nova senha' : 'Sua senha'}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isSignUp || isRecover ? 'new-password' : 'current-password'}
                textContentType={isSignUp || isRecover ? 'newPassword' : 'password'}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                rightElement={
                  <Pressable
                    onPress={() => setShowPassword((current) => !current)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
                  </Pressable>
                }
              />
              {!isSignUp && !isRecover ? (
                <Pressable
                  onPress={() => switchMode('recover')}
                  disabled={isSubmitting}
                  hitSlop={8}
                  style={styles.forgotLink}
                  accessibilityRole="button"
                  accessibilityLabel="Esqueci minha senha"
                >
                  <Text style={styles.forgotText}>Esqueci minha senha</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={submitDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: submitDisabled, busy: isSubmitting }}
          style={({ pressed }) => [
            styles.submitButton,
            (isSubmitting || blockedByCooldown) && styles.submitLoading,
            pressed && styles.submitPressed,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.background} />
          ) : (
            <Text style={styles.submitText}>{submitLabel}</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => switchMode(isRecover || isSignUp ? 'signin' : 'signup')}
          disabled={isSubmitting}
          hitSlop={8}
          style={styles.switchLink}
          accessibilityRole="button"
        >
          <Text style={styles.switchText}>
            {isRecover ? 'Lembrou da senha? ' : isSignUp ? 'Já tem uma conta? ' : 'Ainda não tem conta? '}
            <Text style={styles.switchTextStrong}>{isRecover || isSignUp ? 'Entrar' : 'Criar conta'}</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------------------- Componentes locais ------------------------------------------- */

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.segment, active && styles.segmentActive]}
    >
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Banner({
  icon,
  text,
  isError = false,
}: {
  icon: 'bag-handle-outline' | 'checkmark-circle-outline' | 'alert-circle-outline';
  text: string;
  isError?: boolean;
}) {
  return (
    <View style={[styles.banner, isError && styles.bannerError]} accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.bannerText}>{text}</Text>
    </View>
  );
}

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  inputRef?: Ref<TextInputHandle>;
  rightElement?: ReactNode;
}

function Input({ label, error, hint, inputRef, rightElement, ...inputProps }: InputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
        <TextInput
          ref={inputRef}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          style={styles.input}
          {...inputProps}
        />
        {rightElement}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hintText}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  brand: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 4,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  storeName: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textMuted,
  },
  segmentTextActive: {
    color: colors.background,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  bannerError: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  inputBoxError: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: colors.text,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  hintText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  submitButton: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.primary,
  },
  submitLoading: {
    opacity: 0.8,
  },
  submitPressed: {
    opacity: 0.85,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.background,
  },
  recoverTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -4,
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  codeActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  linkDisabled: {
    color: colors.textMuted,
  },
  existsActions: {
    flexDirection: 'row',
    gap: 20,
    paddingHorizontal: 4,
  },
  existsAction: {
    paddingVertical: 2,
  },
  existsActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  switchLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  switchTextStrong: {
    fontWeight: '800',
    color: colors.primary,
  },
});