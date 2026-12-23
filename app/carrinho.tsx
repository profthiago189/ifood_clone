import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef, type Ref } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuantityStepper } from '@/components/QuantityStepper';
import { STORE_WHATSAPP_NUMBER } from '@/constants/config';
import { store } from '@/constants/store';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useAddresses } from '@/hooks/useAddresses';
import { useCatalog } from '@/hooks/useCatalog';
import { useCheckout } from '@/hooks/useCheckout';
import { OrderError } from '@/services/orderService';
import type { Address } from '@/types/address';
import type { CartItem } from '@/types/catalog';
import type { CreateOrderItemInput, DeliveryInfo, PaymentMethod, VerifiedOrder } from '@/types/order';
import { formatCurrency } from '@/utils/format';
import { buildOrderMessage, buildWhatsAppUrl, type OrderMessageDetails } from '@/utils/order';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Tipos das instâncias (refs) derivados dos próprios componentes. Nas versões recentes do React Native
 * `ScrollView` e `TextInput` não são mais classes, então `useRef<ScrollView>` deixou de funcionar.
 */
type ScrollViewHandle = ComponentRef<typeof ScrollView>;
type TextInputHandle = ComponentRef<typeof TextInput>;

interface PaymentOption {
  method: PaymentMethod;
  label: string;
  hint: string;
  icon: IconName;
}

const paymentOptions: PaymentOption[] = [
  { method: 'pix', label: 'Pix', hint: 'A chave é enviada pelo WhatsApp', icon: 'qr-code-outline' },
  { method: 'credit_card', label: 'Cartão de crédito', hint: 'Maquininha na entrega', icon: 'card-outline' },
  { method: 'cash', label: 'Dinheiro', hint: 'Pagamento na entrega', icon: 'cash-outline' },
];

type FormErrors = Partial<Record<keyof DeliveryInfo | 'paymentMethod' | 'changeFor', string>>;

const emptyDelivery: DeliveryInfo = {
  customerName: '',
  street: '',
  number: '',
  neighborhood: '',
  complement: '',
};

/** Converte "50", "50,00" ou "R$ 50,00" em número; retorna NaN se não for um valor válido. */
function parseMoney(text: string): number {
  const cleaned = text.replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.');
  return cleaned === '' ? NaN : Number(cleaned);
}

/** Remove espaços extras e quebras de linha (o servidor aplica a mesma normalização). */
function collapseSpaces(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Ex.: "Rua das Flores, 120 - Centro (apto 301)". */
function formatAddress(delivery: DeliveryInfo): string {
  const main = `${collapseSpaces(delivery.street)}, ${collapseSpaces(delivery.number)} - ${collapseSpaces(delivery.neighborhood)}`;
  const complement = collapseSpaces(delivery.complement);
  return complement ? `${main} (${complement})` : main;
}

/**
 * Converte o carrinho no payload da RPC: só ids e quantidades (+ ids das opções escolhidas e a observação).
 * Preços e totais NUNCA são enviados; o servidor busca os valores reais no banco.
 */
function toOrderItems(items: CartItem[]): CreateOrderItemInput[] {
  return items.map((item) => ({
    product_id: item.product.id,
    quantity: item.quantity,
    options:
      item.selectedOptions.length > 0
        ? item.selectedOptions.map((option) => ({ group_id: option.groupId, option_id: option.optionId }))
        : undefined,
    notes: item.notes,
  }));
}

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { items, subtotal, deliveryFee, total, updateQuantity, clearCart } = useCart();
  const { user, signOut } = useAuth();
  const { isSubmitting, submitOrder } = useCheckout();
  const { addresses, defaultAddress, loading: loadingAddresses } = useAddresses(user?.id);
  const { refresh: refreshCatalog } = useCatalog();

  const [delivery, setDelivery] = useState<DeliveryInfo>(emptyDelivery);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [changeText, setChangeText] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  // Endereço salvo aplicado ao formulário (null = digitado à mão ou ainda não aplicado).
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  // Verdadeiro quando o cliente mexeu no endereço: nunca sobrescrevemos o que ele digitou.
  const addressTouched = useRef(false);

  const scrollRef = useRef<ScrollViewHandle>(null);
  const sectionY = useRef({ delivery: 0, payment: 0 });
  const streetRef = useRef<TextInputHandle>(null);
  const numberRef = useRef<TextInputHandle>(null);
  const neighborhoodRef = useRef<TextInputHandle>(null);
  const complementRef = useRef<TextInputHandle>(null);

  const belowMinimum = subtotal < store.minimumOrder;
  const isCash = paymentMethod === 'cash';

  const updateField = (field: keyof DeliveryInfo, value: string) => {
    if (field !== 'customerName') {
      addressTouched.current = true;
      setSelectedAddressId(null);
    }
    setDelivery((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const selectPayment = (method: PaymentMethod) => {
    setPaymentMethod(method);
    setErrors((current) => ({ ...current, paymentMethod: undefined, changeFor: undefined }));
    if (method !== 'cash') setChangeText('');
  };

  /** Copia um endereço salvo para o formulário de entrega. */
  const applyAddress = (address: Address) => {
    addressTouched.current = false;
    setSelectedAddressId(address.id);
    setDelivery((current) => ({
      ...current,
      street: address.street,
      number: address.number,
      neighborhood: address.neighborhood,
      complement: address.complement,
    }));
    setErrors((current) => ({ ...current, street: undefined, number: undefined, neighborhood: undefined }));
  };

  // Preenche sozinho com o endereço padrão (e acompanha edições feitas em "Meus endereços" ao voltar).
  // Se o cliente já digitou algo, o que ele escreveu é respeitado.
  useEffect(() => {
    if (addressTouched.current) return;

    const selected = selectedAddressId ? addresses.find((address) => address.id === selectedAddressId) : undefined;
    const target = selected ?? (selectedAddressId ? undefined : defaultAddress);
    if (target) applyAddress(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses, defaultAddress]);

  // Pré-preenche o nome com o informado no cadastro (o cliente ainda pode alterar).
  useEffect(() => {
    const registeredName = user?.user_metadata?.name;
    if (typeof registeredName === 'string' && registeredName.trim().length > 0) {
      setDelivery((current) =>
        current.customerName.length > 0 ? current : { ...current, customerName: registeredName.trim() }
      );
    }
  }, [user]);

  /** Abre o login sem mexer no carrinho (ele fica guardado no CartContext). */
  const goToLogin = () => {
    router.push({ pathname: '/login', params: { reason: 'checkout' } });
  };

  const handleSignOut = () => {
    Alert.alert('Sair da conta', 'Deseja sair da sua conta? Os itens do carrinho serão mantidos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: () => {
          signOut().catch(() => Alert.alert('Não foi possível sair', 'Tente novamente em instantes.'));
        },
      },
    ]);
  };

  const handleClearCart = () => {
    Alert.alert('Esvaziar carrinho', 'Deseja remover todos os itens do carrinho?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Esvaziar', style: 'destructive', onPress: clearCart },
    ]);
  };

  /** Valida os campos obrigatórios e devolve os erros encontrados e o valor do troco (se houver). */
  const validate = (): { errors: FormErrors; changeFor?: number } => {
    const found: FormErrors = {};

    if (delivery.customerName.trim().length < 2) found.customerName = 'Informe seu nome.';
    if (delivery.street.trim().length === 0) found.street = 'Informe a rua.';
    if (delivery.number.trim().length === 0) found.number = 'Informe o número (ou S/N).';
    if (delivery.neighborhood.trim().length === 0) found.neighborhood = 'Informe o bairro.';
    if (paymentMethod === null) found.paymentMethod = 'Escolha a forma de pagamento.';

    let changeFor: number | undefined;
    if (isCash && changeText.trim().length > 0) {
      const parsed = parseMoney(changeText);
      if (Number.isNaN(parsed) || parsed <= 0) {
        found.changeFor = 'Digite um valor válido.';
      } else if (parsed < total) {
        found.changeFor = `O valor precisa ser maior ou igual ao total (${formatCurrency(total)}).`;
      } else {
        changeFor = parsed;
      }
    }

    return { errors: found, changeFor };
  };

  /** Leva o cliente ao acompanhamento. `replace` troca o carrinho na pilha: "voltar" leva ao cardápio. */
  const goToOrder = (orderId: string) => {
    router.replace({ pathname: '/pedido/[id]', params: { id: orderId } });
  };

  /** Abre o WhatsApp com a mensagem montada só com os valores oficiais do servidor. Se falhar, oferece tentar de novo. */
  const openWhatsApp = async (order: VerifiedOrder, details: OrderMessageDetails): Promise<void> => {
    const url = buildWhatsAppUrl(STORE_WHATSAPP_NUMBER, buildOrderMessage(order, details));

    try {
      await Linking.openURL(url);
    } catch {
      // O pedido já foi registrado; permite tentar abrir o WhatsApp de novo sem criar outro pedido.
      Alert.alert(
        'Não foi possível abrir o WhatsApp',
        `Seu pedido foi registrado com o código #${order.verification_code}, mas o WhatsApp não abriu. Verifique se ele está instalado e tente novamente.`,
        [
          { text: 'Fechar', style: 'cancel' },
          { text: 'Tentar novamente', onPress: () => void openWhatsApp(order, details) },
        ]
      );
    }
  };

  /**
   * Pedido registrado no servidor: leva o cliente ao acompanhamento e esvazia o carrinho. Isso acontece mesmo
   * que o WhatsApp falhe ao abrir, porque o pedido já existe e reenviar o carrinho criaria um pedido duplicado.
   * (A navegação vem antes da limpeza para a tela do carrinho não "piscar" vazia.)
   */
  const finishOrder = async (order: VerifiedOrder, details: OrderMessageDetails): Promise<void> => {
    goToOrder(order.order_id);
    clearCart();
    await openWhatsApp(order, details);
  };

  const showOrderError = (error: unknown) => {
    if (!(error instanceof OrderError)) {
      console.warn('[carrinho] Erro inesperado ao finalizar o pedido:', error);
      Alert.alert('Algo deu errado', 'Não foi possível finalizar o pedido agora. Tente novamente em instantes.');
      return;
    }

    if (error.kind === 'unauthenticated') {
      Alert.alert('Entre para continuar', error.message, [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Entrar', onPress: goToLogin },
      ]);
      return;
    }

    if (error.kind === 'network') {
      Alert.alert('Sem conexão', error.message);
      return;
    }

    if (error.kind === 'rejected') {
      // Provavelmente o cardápio mudou (produto pausado, preço ou opção alterados): atualiza em segundo plano.
      void refreshCatalog();
      Alert.alert(
        'Não foi possível finalizar',
        `${error.message}\n\nAtualizamos o cardápio. Revise seu carrinho e tente novamente.`
      );
      return;
    }

    Alert.alert('Algo deu errado', error.message);
  };

  const handleSubmit = async () => {
    if (isSubmitting || items.length === 0 || belowMinimum) return;

    // Sem login não há pedido: vai para a tela de login (com aviso) e o carrinho continua intacto.
    if (!user) {
      goToLogin();
      return;
    }

    const result = validate();
    setErrors(result.errors);

    const deliveryFields: (keyof DeliveryInfo)[] = ['customerName', 'street', 'number', 'neighborhood'];
    if (deliveryFields.some((field) => result.errors[field])) {
      scrollRef.current?.scrollTo({ y: Math.max(sectionY.current.delivery - 8, 0), animated: true });
      return;
    }
    if (result.errors.paymentMethod || result.errors.changeFor || paymentMethod === null) {
      scrollRef.current?.scrollTo({ y: Math.max(sectionY.current.payment - 8, 0), animated: true });
      return;
    }

    const customerName = collapseSpaces(delivery.customerName);
    const customerAddress = formatAddress(delivery);
    const details: OrderMessageDetails = {
      customerName,
      customerAddress,
      paymentMethod,
      changeFor: result.changeFor,
    };

    try {
      await submitOrder(
        {
          customerName,
          customerAddress,
          paymentMethod,
          changeFor: result.changeFor,
          items: toOrderItems(items),
        },
        (order) => finishOrder(order, details)
      );
    } catch (error) {
      // Nenhuma abertura do WhatsApp acontece quando o servidor recusa ou a conexão falha.
      showOrderError(error);
    }
  };

  const onSectionLayout = (key: 'delivery' | 'payment') => (event: LayoutChangeEvent) => {
    sectionY.current[key] = event.nativeEvent.layout.y;
  };

  /* ------------------------------------------- Estado vazio ------------------------------------------ */

  if (items.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Header onBack={() => router.back()} />
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bag-handle-outline" size={44} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Seu carrinho está vazio</Text>
          <Text style={styles.emptyText}>
            Que tal dar uma olhada no cardápio? Os itens que você escolher aparecem aqui.
          </Text>
          <Pressable
            onPress={() => router.navigate('/')}
            style={styles.emptyButton}
            accessibilityRole="button"
            accessibilityLabel="Voltar ao cardápio"
          >
            <Text style={styles.emptyButtonText}>Voltar ao cardápio</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  /* ------------------------------------------------ Carrinho ----------------------------------------- */

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header onBack={() => router.back()} onClear={handleClearCart} />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Itens */}
        <Text style={styles.sectionTitle}>Seus itens</Text>
        {items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.product.name}</Text>
              {item.selectedOptions.length > 0 ? (
                <Text style={styles.itemDetail}>
                  {item.selectedOptions
                    .map((option) =>
                      option.price > 0 ? `${option.name} (+${formatCurrency(option.price)})` : option.name
                    )
                    .join(', ')}
                </Text>
              ) : null}
              {item.notes ? <Text style={styles.itemDetail}>Obs.: {item.notes}</Text> : null}
              <Text style={styles.itemPrice}>{formatCurrency(item.totalPrice)}</Text>
            </View>
            <QuantityStepper
              value={item.quantity}
              onChange={(quantity) => updateQuantity(item.id, quantity)}
              removable
            />
          </View>
        ))}

        <Pressable
          onPress={() => router.navigate('/')}
          style={styles.addMore}
          accessibilityRole="button"
          accessibilityLabel="Adicionar mais itens"
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
          <Text style={styles.addMoreText}>Adicionar mais itens</Text>
        </Pressable>

        {/* Dados de entrega */}
        <View onLayout={onSectionLayout('delivery')} style={styles.section}>
          <Text style={styles.sectionTitle}>Dados de entrega</Text>

          {user ? (
            <View style={styles.accountRow}>
              <Ionicons name="person-circle-outline" size={22} color={colors.textMuted} />
              <Text style={styles.accountText} numberOfLines={1}>
                {user.email}
              </Text>
              <Pressable onPress={handleSignOut} hitSlop={8} accessibilityRole="button" accessibilityLabel="Sair da conta">
                <Text style={styles.accountAction}>Sair</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={goToLogin}
              style={styles.accountRow}
              accessibilityRole="button"
              accessibilityLabel="Entrar ou criar conta"
            >
              <Ionicons name="person-circle-outline" size={22} color={colors.primary} />
              <Text style={styles.accountText}>Entre ou crie sua conta para finalizar o pedido</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          )}

          {user && addresses.length > 0 ? (
            <View style={styles.savedBlock}>
              <View style={styles.savedHeader}>
                <Text style={styles.savedLabel}>Endereços salvos</Text>
                <Pressable
                  onPress={() => router.push('../enderecos')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Gerenciar endereços"
                >
                  <Text style={styles.savedManage}>Gerenciar</Text>
                </Pressable>
              </View>
              <View style={styles.savedChips}>
                {addresses.map((address) => {
                  const active = address.id === selectedAddressId;
                  return (
                    <Pressable
                      key={address.id}
                      onPress={() => applyAddress(address)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      accessibilityLabel={`Usar endereço ${address.nickname}`}
                      style={[styles.savedChip, active && styles.savedChipActive]}
                    >
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'location-outline'}
                        size={16}
                        color={active ? colors.background : colors.textMuted}
                      />
                      <Text style={[styles.savedChipText, active && styles.savedChipTextActive]}>
                        {address.nickname}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : user && !loadingAddresses ? (
            <Pressable
              onPress={() => router.push('../enderecos')}
              style={styles.accountRow}
              accessibilityRole="button"
              accessibilityLabel="Salvar um endereço"
            >
              <Ionicons name="location-outline" size={22} color={colors.primary} />
              <Text style={styles.accountText}>Salve seu endereço para preencher mais rápido nos próximos pedidos</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          ) : null}

          <Field
            label="Nome"
            required
            value={delivery.customerName}
            onChangeText={(text) => updateField('customerName', text)}
            error={errors.customerName}
            placeholder="Como podemos te chamar?"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => streetRef.current?.focus()}
            blurOnSubmit={false}
          />

          <Field
            label="Rua"
            required
            inputRef={streetRef}
            value={delivery.street}
            onChangeText={(text) => updateField('street', text)}
            error={errors.street}
            placeholder="Nome da rua ou avenida"
            autoCapitalize="words"
            textContentType="streetAddressLine1"
            returnKeyType="next"
            onSubmitEditing={() => numberRef.current?.focus()}
            blurOnSubmit={false}
          />

          <View style={styles.twoColumns}>
            <View style={styles.columnSmall}>
              <Field
                label="Número"
                required
                inputRef={numberRef}
                value={delivery.number}
                onChangeText={(text) => updateField('number', text)}
                error={errors.number}
                placeholder="Ex.: 120"
                autoCapitalize="characters"
                returnKeyType="next"
                onSubmitEditing={() => neighborhoodRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>
            <View style={styles.columnLarge}>
              <Field
                label="Bairro"
                required
                inputRef={neighborhoodRef}
                value={delivery.neighborhood}
                onChangeText={(text) => updateField('neighborhood', text)}
                error={errors.neighborhood}
                placeholder="Seu bairro"
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => complementRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>
          </View>

          <Field
            label="Complemento"
            inputRef={complementRef}
            value={delivery.complement}
            onChangeText={(text) => updateField('complement', text)}
            placeholder="Apto, bloco, ponto de referência (opcional)"
            autoCapitalize="sentences"
            textContentType="streetAddressLine2"
            returnKeyType="done"
          />
        </View>

        {/* Forma de pagamento */}
        <View onLayout={onSectionLayout('payment')} style={styles.section}>
          <Text style={styles.sectionTitle}>
            Forma de pagamento <Text style={styles.requiredMark}>*</Text>
          </Text>

          {paymentOptions.map((option) => {
            const isSelected = paymentMethod === option.method;
            return (
              <Pressable
                key={option.method}
                onPress={() => selectPayment(option.method)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                style={[styles.paymentRow, isSelected && styles.paymentRowSelected]}
              >
                <Ionicons name={option.icon} size={24} color={isSelected ? colors.primary : colors.textMuted} />
                <View style={styles.paymentTexts}>
                  <Text style={styles.paymentLabel}>{option.label}</Text>
                  <Text style={styles.paymentHint}>{option.hint}</Text>
                </View>
                <Ionicons
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={24}
                  color={isSelected ? colors.primary : colors.textMuted}
                />
              </Pressable>
            );
          })}
          {errors.paymentMethod ? <Text style={styles.errorText}>{errors.paymentMethod}</Text> : null}

          {/* Troco: o campo só fica habilitado quando o pagamento é em dinheiro */}
          <Field
            label="Troco para quanto?"
            value={changeText}
            onChangeText={(text) => {
              setChangeText(text);
              setErrors((current) => ({ ...current, changeFor: undefined }));
            }}
            editable={isCash}
            error={errors.changeFor}
            placeholder={isCash ? 'Opcional. Ex.: 50,00' : 'Disponível ao escolher Dinheiro'}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />
        </View>

        {/* Resumo financeiro */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumo</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Taxa de entrega</Text>
            <Text style={styles.summaryValue}>{formatCurrency(deliveryFee)}</Text>
          </View>
          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
          </View>

          {belowMinimum ? (
            <Text style={styles.errorText}>
              O pedido mínimo é de {formatCurrency(store.minimumOrder)} em itens. Faltam{' '}
              {formatCurrency(store.minimumOrder - subtotal)}.
            </Text>
          ) : null}

          <Text style={styles.priceHint}>
            O valor final é confirmado ao finalizar, com os preços atuais do cardápio.
          </Text>
        </View>
      </ScrollView>

      {/* Bloqueia toques (formulário, quantidades e voltar) enquanto o pedido é enviado */}
      {isSubmitting ? <View style={styles.blocker} /> : null}

      {/* Rodapé fixo */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable
          onPress={handleSubmit}
          disabled={isSubmitting || belowMinimum}
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting || belowMinimum, busy: isSubmitting }}
          accessibilityLabel={
            isSubmitting ? 'Enviando pedido' : `Finalizar no WhatsApp, total estimado ${formatCurrency(total)}`
          }
          style={({ pressed }) => [
            styles.submitButton,
            belowMinimum && styles.submitDisabled,
            isSubmitting && styles.submitLoading,
            pressed && styles.submitPressed,
          ]}
        >
          <View style={styles.submitLeft}>
            {isSubmitting ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <Ionicons name="logo-whatsapp" size={22} color={colors.background} />
            )}
            <Text style={styles.submitText}>{isSubmitting ? 'Enviando pedido...' : 'Finalizar no WhatsApp'}</Text>
          </View>
          {isSubmitting ? null : <Text style={styles.submitText}>{formatCurrency(total)}</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/* ----------------------------------------------- Cabeçalho ---------------------------------------------- */

function Header({ onBack, onClear }: { onBack: () => void; onClear?: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
      >
        <Ionicons name="arrow-back" size={22} color={colors.text} />
      </Pressable>
      <Text style={styles.headerTitle}>Carrinho</Text>
      {onClear ? (
        <Pressable onPress={onClear} hitSlop={8} accessibilityRole="button" accessibilityLabel="Esvaziar carrinho">
          <Text style={styles.headerAction}>Esvaziar</Text>
        </Pressable>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );
}

/* ------------------------------------------- Campo de formulário ---------------------------------------- */

interface FieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  error?: string;
  inputRef?: Ref<TextInputHandle>;
}

function Field({ label, required = false, error, inputRef, editable = true, style, ...inputProps }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={styles.requiredMark}> *</Text> : null}
      </Text>
      <TextInput
        ref={inputRef}
        editable={editable}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        style={[styles.input, !editable && styles.inputDisabled, error ? styles.inputError : null, style]}
        {...inputProps}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  headerAction: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 10,
  },
  sectionTitle: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 4,
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  requiredMark: {
    color: colors.primary,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  itemDetail: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  itemPrice: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  addMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  addMoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
    fontSize: 15,
    color: colors.text,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  inputError: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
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
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paymentRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  paymentTexts: {
    flex: 1,
    gap: 2,
  },
  paymentLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  paymentHint: {
    fontSize: 13,
    color: colors.textMuted,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.text,
  },
  totalRow: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  totalLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  totalValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  accountText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  accountAction: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  savedBlock: {
    gap: 8,
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  savedLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  savedManage: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  savedChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  savedChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  savedChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  savedChipTextActive: {
    color: colors.background,
  },
  priceHint: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  blocker: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 18,
    borderRadius: 26,
    backgroundColor: colors.primary,
  },
  submitLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitDisabled: {
    backgroundColor: colors.border,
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
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  emptyButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.background,
  },
});