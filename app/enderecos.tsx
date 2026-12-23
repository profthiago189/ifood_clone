import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
    ActivityIndicator,
    Alert,
    BackHandler,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormField, type TextInputHandle } from '@/components/FormField';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAddresses } from '@/hooks/useAddresses';
import { ADDRESS_LIMITS, MAX_ADDRESSES } from '@/services/addressService';
import type { Address } from '@/types/address';

type IconName = ComponentProps<typeof Ionicons>['name'];

type NicknameChoice = 'Casa' | 'Trabalho' | 'Outro';
const NICKNAME_CHOICES: readonly NicknameChoice[] = ['Casa', 'Trabalho', 'Outro'];

type FieldName = 'nickname' | 'street' | 'number' | 'neighborhood';
type FieldErrors = Partial<Record<FieldName, string>>;

/** `null` = lista; `'new'` = cadastrando; um `Address` = editando. */
type FormTarget = Address | 'new' | null;

function nicknameIcon(nickname: string): IconName {
  const normalized = nickname.trim().toLowerCase();
  if (normalized === 'casa') return 'home-outline';
  if (normalized === 'trabalho') return 'briefcase-outline';
  return 'location-outline';
}

function describeAddress(address: Address): string {
  const main = `${address.street}, ${address.number} - ${address.neighborhood}`;
  return address.complement ? `${main} (${address.complement})` : main;
}

export default function AddressesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { addresses, loading, save, remove, makeDefault } = useAddresses(user?.id);

  const [target, setTarget] = useState<FormTarget>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Campos do formulário
  const [choice, setChoice] = useState<NicknameChoice>('Casa');
  const [customNickname, setCustomNickname] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [complement, setComplement] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const numberRef = useRef<TextInputHandle>(null);
  const neighborhoodRef = useRef<TextInputHandle>(null);
  const complementRef = useRef<TextInputHandle>(null);

  const isFormOpen = target !== null;
  const editing = target !== null && target !== 'new' ? target : null;
  // O primeiro endereço (ou o que já é o padrão) não pode ficar sem padrão.
  const mustBeDefault = target === 'new' ? addresses.length === 0 : (editing?.isDefault ?? false);

  const openForm = (next: Address | 'new') => {
    setErrors({});
    if (next === 'new') {
      setChoice(addresses.some((address) => address.nickname.toLowerCase() === 'casa') ? 'Trabalho' : 'Casa');
      setCustomNickname('');
      setStreet('');
      setNumber('');
      setNeighborhood('');
      setComplement('');
      setSetAsDefault(addresses.length === 0);
    } else {
      const known = NICKNAME_CHOICES.find((option) => option !== 'Outro' && option === next.nickname);
      setChoice(known ?? 'Outro');
      setCustomNickname(known ? '' : next.nickname);
      setStreet(next.street);
      setNumber(next.number);
      setNeighborhood(next.neighborhood);
      setComplement(next.complement);
      setSetAsDefault(next.isDefault);
    }
    setTarget(next);
  };

  const closeForm = useCallback(() => setTarget(null), []);

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const handleBack = useCallback(() => {
    if (isFormOpen) closeForm();
    else goBack();
  }, [isFormOpen, closeForm, goBack]);

  // Botão voltar do Android fecha o formulário antes de sair da tela.
  useEffect(() => {
    if (!isFormOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeForm();
      return true;
    });
    return () => subscription.remove();
  }, [isFormOpen, closeForm]);

  const clearError = (field: FieldName) => setErrors((current) => ({ ...current, [field]: undefined }));

  const validate = (): FieldErrors => {
    const found: FieldErrors = {};
    const nickname = choice === 'Outro' ? customNickname.trim() : choice;

    if (nickname.length === 0) found.nickname = 'Dê um apelido ao endereço (ex.: Casa da praia).';
    if (street.trim().length === 0) found.street = 'Informe a rua.';
    if (number.trim().length === 0) found.number = 'Informe o número (ou S/N).';
    if (neighborhood.trim().length === 0) found.neighborhood = 'Informe o bairro.';
    return found;
  };

  const handleSave = async () => {
    if (isSaving) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setIsSaving(true);
    try {
      await save(
        {
          nickname: choice === 'Outro' ? customNickname : choice,
          street,
          number,
          neighborhood,
          complement,
        },
        { id: editing?.id, makeDefault: mustBeDefault || setAsDefault }
      );
      closeForm();
    } catch (error) {
      Alert.alert(
        'Não foi possível salvar',
        error instanceof Error ? error.message : 'Tente novamente em instantes.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const confirmRemove = (address: Address) => {
    Alert.alert('Excluir endereço', `Deseja excluir o endereço "${address.nickname}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          setBusyId(address.id);
          try {
            await remove(address.id);
          } catch {
            Alert.alert('Não foi possível excluir', 'Tente novamente em instantes.');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const handleMakeDefault = async (address: Address) => {
    setBusyId(address.id);
    try {
      await makeDefault(address.id);
    } catch {
      Alert.alert('Não foi possível alterar', 'Tente novamente em instantes.');
    } finally {
      setBusyId(null);
    }
  };

  /* ------------------------------------------------ Conteúdo ------------------------------------------------ */

  let body: ReactNode;

  if (authLoading || (loading && user)) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  } else if (!user) {
    body = (
      <View style={styles.center}>
        <Ionicons name="person-circle-outline" size={48} color={colors.textMuted} />
        <Text style={styles.messageTitle}>Entre para salvar endereços</Text>
        <Text style={styles.messageText}>Seus endereços ficam ligados à sua conta neste aparelho.</Text>
        <Pressable
          onPress={() => router.push('/login')}
          style={styles.messageButton}
          accessibilityRole="button"
          accessibilityLabel="Entrar"
        >
          <Text style={styles.messageButtonText}>Entrar</Text>
        </Pressable>
      </View>
    );
  } else if (isFormOpen) {
    body = (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.formContent}
        >
          <Text style={styles.formTitle}>{editing ? 'Editar endereço' : 'Novo endereço'}</Text>

          <View style={styles.block}>
            <Text style={styles.label}>
              Apelido <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.chips}>
              {NICKNAME_CHOICES.map((option) => {
                const active = choice === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      setChoice(option);
                      clearError('nickname');
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Ionicons
                      name={nicknameIcon(option)}
                      size={16}
                      color={active ? colors.background : colors.textMuted}
                    />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>
            {choice === 'Outro' ? (
              <FormField
                label="Nome do endereço"
                value={customNickname}
                onChangeText={(text) => {
                  setCustomNickname(text);
                  clearError('nickname');
                }}
                maxLength={ADDRESS_LIMITS.nickname}
                placeholder="Ex.: Casa da praia"
                autoCapitalize="sentences"
                returnKeyType="next"
              />
            ) : null}
            {errors.nickname ? <Text style={styles.errorText}>{errors.nickname}</Text> : null}
          </View>

          <FormField
            label="Rua"
            required
            value={street}
            onChangeText={(text) => {
              setStreet(text);
              clearError('street');
            }}
            error={errors.street}
            maxLength={ADDRESS_LIMITS.street}
            placeholder="Nome da rua ou avenida"
            autoCapitalize="words"
            textContentType="streetAddressLine1"
            returnKeyType="next"
            onSubmitEditing={() => numberRef.current?.focus()}
            blurOnSubmit={false}
          />

          <View style={styles.twoColumns}>
            <View style={styles.columnSmall}>
              <FormField
                label="Número"
                required
                inputRef={numberRef}
                value={number}
                onChangeText={(text) => {
                  setNumber(text);
                  clearError('number');
                }}
                error={errors.number}
                maxLength={ADDRESS_LIMITS.number}
                placeholder="Ex.: 120"
                autoCapitalize="characters"
                returnKeyType="next"
                onSubmitEditing={() => neighborhoodRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>
            <View style={styles.columnLarge}>
              <FormField
                label="Bairro"
                required
                inputRef={neighborhoodRef}
                value={neighborhood}
                onChangeText={(text) => {
                  setNeighborhood(text);
                  clearError('neighborhood');
                }}
                error={errors.neighborhood}
                maxLength={ADDRESS_LIMITS.neighborhood}
                placeholder="Seu bairro"
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => complementRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>
          </View>

          <FormField
            label="Complemento"
            inputRef={complementRef}
            value={complement}
            onChangeText={setComplement}
            maxLength={ADDRESS_LIMITS.complement}
            placeholder="Apto, bloco, ponto de referência (opcional)"
            autoCapitalize="sentences"
            textContentType="streetAddressLine2"
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />

          <View style={styles.defaultRow}>
            <View style={styles.defaultTexts}>
              <Text style={styles.defaultTitle}>Endereço padrão</Text>
              <Text style={styles.defaultHint}>
                {mustBeDefault
                  ? editing
                    ? 'Este já é o seu endereço padrão.'
                    : 'O primeiro endereço salvo é o padrão.'
                  : 'Será preenchido automaticamente no carrinho.'}
              </Text>
            </View>
            <Switch
              value={mustBeDefault || setAsDefault}
              onValueChange={setSetAsDefault}
              disabled={mustBeDefault}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.background}
              accessibilityLabel="Definir como endereço padrão"
            />
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            onPress={closeForm}
            disabled={isSaving}
            style={styles.cancelButton}
            accessibilityRole="button"
            accessibilityLabel="Cancelar"
          >
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSaving, busy: isSaving }}
            style={({ pressed }) => [styles.saveButton, isSaving && styles.saveLoading, pressed && styles.pressed]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <Text style={styles.saveText}>Salvar endereço</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  } else {
    const atLimit = addresses.length >= MAX_ADDRESSES;

    body = (
      <>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            addresses.length === 0 && styles.listEmpty,
            { paddingBottom: 96 + insets.bottom },
          ]}
        >
          {addresses.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Ionicons name="location-outline" size={40} color={colors.primary} />
              </View>
              <Text style={styles.messageTitle}>Nenhum endereço salvo</Text>
              <Text style={styles.messageText}>
                Cadastre seus endereços e o padrão será preenchido sozinho no carrinho.
              </Text>
            </View>
          ) : (
            addresses.map((address) => (
              <View key={address.id} style={[styles.card, address.isDefault && styles.cardDefault]}>
                <View style={styles.cardTop}>
                  <View style={styles.cardIcon}>
                    <Ionicons name={nicknameIcon(address.nickname)} size={20} color={colors.primary} />
                  </View>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {address.nickname}
                  </Text>
                  {address.isDefault ? (
                    <View style={styles.defaultPill}>
                      <Text style={styles.defaultPillText}>Padrão</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.cardAddress}>{describeAddress(address)}</Text>

                <View style={styles.cardActions}>
                  <CardAction
                    icon="create-outline"
                    label="Editar"
                    disabled={busyId === address.id}
                    onPress={() => openForm(address)}
                  />
                  {address.isDefault ? null : (
                    <CardAction
                      icon="star-outline"
                      label="Tornar padrão"
                      disabled={busyId === address.id}
                      onPress={() => handleMakeDefault(address)}
                    />
                  )}
                  <CardAction
                    icon="trash-outline"
                    label="Excluir"
                    disabled={busyId === address.id}
                    onPress={() => confirmRemove(address)}
                  />
                </View>
              </View>
            ))
          )}
        </ScrollView>

        <View style={[styles.footer, styles.footerSingle, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {atLimit ? (
            <Text style={styles.limitText}>Limite de {MAX_ADDRESSES} endereços atingido. Exclua um para adicionar outro.</Text>
          ) : (
            <Pressable
              onPress={() => openForm('new')}
              style={({ pressed }) => [styles.saveButton, styles.addButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Adicionar endereço"
            >
              <Ionicons name="add" size={22} color={colors.background} />
              <Text style={styles.saveText}>Adicionar endereço</Text>
            </Pressable>
          )}
        </View>
      </>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Meus endereços</Text>
        <View style={styles.headerSpacer} />
      </View>
      {body}
    </View>
  );
}

function CardAction({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && styles.actionDisabled]}
    >
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  headerSpacer: {
    width: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  messageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
  messageButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  messageButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.background,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  cardDefault: {
    borderColor: colors.primary,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  cardTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  defaultPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  defaultPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.background,
  },
  cardAddress: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingTop: 4,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  actionDisabled: {
    opacity: 0.4,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  formContent: {
    padding: 16,
    gap: 16,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  block: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  required: {
    color: colors.primary,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  chipTextActive: {
    color: colors.background,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  twoColumns: {
    flexDirection: 'row',
    gap: 12,
  },
  columnSmall: {
    flex: 1,
  },
  columnLarge: {
    flex: 2,
  },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  defaultTexts: {
    flex: 1,
    gap: 2,
  },
  defaultTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  defaultHint: {
    fontSize: 13,
    color: colors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footerSingle: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  cancelButton: {
    height: 52,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textMuted,
  },
  saveButton: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.primary,
  },
  addButton: {
    flexDirection: 'row',
    gap: 6,
  },
  saveLoading: {
    opacity: 0.8,
  },
  saveText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.background,
  },
  limitText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
  },
});