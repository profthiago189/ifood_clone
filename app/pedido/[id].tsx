import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Easing,
    Linking,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STORE_WHATSAPP_NUMBER } from '@/constants/config';
import { CANCELLED_DESCRIPTION, CANCELLED_LABEL, ORDER_STATUS_STEPS } from '@/constants/orderStatus';
import { colors } from '@/constants/theme';
import { useOrderTracking } from '@/hooks/useOrderTracking';
import type { OrderRecord, OrderStatus } from '@/types/order';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { buildWhatsAppUrl, paymentLabels } from '@/utils/order';

type IconName = ComponentProps<typeof Ionicons>['name'];

const statusIcons: Record<OrderStatus, IconName> = {
  aguardando_autorizacao: 'hourglass-outline',
  autorizado: 'checkmark-circle-outline',
  em_preparacao: 'restaurant-outline',
  saiu_entrega: 'bicycle-outline',
  concluido: 'checkmark-done-circle-outline',
  cancelado: 'close-circle-outline',
};

export default function OrderTrackingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { order, loading, refreshing, error, requiresLogin, notFound, isLive, refresh, retry } =
    useOrderTracking(id);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const openStoreChat = async (code: string) => {
    try {
      await Linking.openURL(buildWhatsAppUrl(STORE_WHATSAPP_NUMBER, `Olá! Gostaria de falar sobre o pedido #${code}.`));
    } catch {
      Alert.alert('Não foi possível abrir o WhatsApp', 'Verifique se ele está instalado e tente novamente.');
    }
  };

  let body: ReactNode;

  if (loading) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.centerText}>Carregando pedido...</Text>
      </View>
    );
  } else if (requiresLogin) {
    body = (
      <Message
        icon="person-circle-outline"
        title="Entre para acompanhar"
        text="Faça login na conta usada no pedido para ver o andamento."
        actionLabel="Entrar"
        onAction={() => router.push('/login')}
      />
    );
  } else if (error && !order) {
    body = (
      <Message
        icon="cloud-offline-outline"
        title="Não foi possível carregar"
        text={error}
        actionLabel="Tentar novamente"
        onAction={retry}
      />
    );
  } else if (notFound || !order) {
    body = (
      <Message
        icon="receipt-outline"
        title="Pedido não encontrado"
        text="Ele pode não existir ou pertencer a outra conta."
        actionLabel="Voltar ao cardápio"
        onAction={() => router.replace('/')}
      />
    );
  } else {
    body = (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <OrderHeader order={order} isLive={isLive} />
        <StatusCard status={order.status} />
        <Timeline status={order.status} />
        <Summary order={order} />

        <Pressable
          onPress={() => openStoreChat(order.verification_code)}
          style={styles.chatButton}
          accessibilityRole="button"
          accessibilityLabel="Falar com a loja no WhatsApp"
        >
          <Ionicons name="logo-whatsapp" size={20} color={colors.primary} />
          <Text style={styles.chatButtonText}>Falar com a loja</Text>
        </Pressable>

        <Pressable
          onPress={() => router.replace('/')}
          style={styles.newOrderButton}
          accessibilityRole="button"
          accessibilityLabel="Fazer novo pedido"
        >
          <Text style={styles.newOrderText}>Fazer novo pedido</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Acompanhar pedido</Text>
        <View style={styles.headerSpacer} />
      </View>
      {body}
    </View>
  );
}

/* ----------------------------------------- Mensagem de estado ----------------------------------------- */

function Message({
  icon,
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={48} color={colors.textMuted} />
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.centerText}>{text}</Text>
      <Pressable onPress={onAction} style={styles.messageButton} accessibilityRole="button" accessibilityLabel={actionLabel}>
        <Text style={styles.messageButtonText}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

/* ------------------------------------- Código, data e conexão ao vivo ------------------------------------- */

function OrderHeader({ order, isLive }: { order: OrderRecord; isLive: boolean }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>Código de verificação</Text>
      <Text style={styles.code} selectable accessibilityLabel={`Código de verificação ${order.verification_code}`}>
        #{order.verification_code}
      </Text>
      <Text style={styles.date}>Feito em {formatDateTime(order.created_at)}</Text>

      <View style={styles.liveRow}>
        <View style={[styles.liveDot, isLive && styles.liveDotOn]} />
        <Text style={styles.liveText}>{isLive ? 'Atualizando ao vivo' : 'Reconectando... puxe a tela para atualizar'}</Text>
      </View>
    </View>
  );
}

/* ------------------------------------------- Status atual ------------------------------------------- */

function StatusCard({ status }: { status: OrderStatus }) {
  const isCancelled = status === 'cancelado';
  const step = ORDER_STATUS_STEPS.find((item) => item.status === status);
  const label = isCancelled ? CANCELLED_LABEL : (step?.label ?? '');
  const description = isCancelled ? CANCELLED_DESCRIPTION : (step?.description ?? '');

  return (
    <View
      style={[styles.statusCard, isCancelled && styles.statusCardCancelled]}
      accessibilityRole="summary"
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.statusIcon, isCancelled && styles.statusIconCancelled]}>
        <Ionicons name={statusIcons[status]} size={26} color={colors.background} />
      </View>
      <View style={styles.statusTexts}>
        <Text style={[styles.statusLabel, isCancelled && styles.statusLabelCancelled]}>{label}</Text>
        <Text style={styles.statusDescription}>{description}</Text>
      </View>
    </View>
  );
}

/* ------------------------------------------ Linha do tempo ------------------------------------------ */

/** Halo que pulsa em volta da etapa atual. */
function PulseHalo() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.halo,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
        },
      ]}
    />
  );
}

function Timeline({ status }: { status: OrderStatus }) {
  const isCancelled = status === 'cancelado';
  const isCompleted = status === 'concluido';
  const currentIndex = ORDER_STATUS_STEPS.findIndex((step) => step.status === status);

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Andamento</Text>

      {ORDER_STATUS_STEPS.map((step, index) => {
        const isLast = index === ORDER_STATUS_STEPS.length - 1;
        // Cancelado: não sabemos até onde o pedido chegou, então toda a linha fica cinza.
        const isDone = !isCancelled && (index < currentIndex || isCompleted);
        const isCurrent = !isCancelled && !isCompleted && index === currentIndex;
        const isHighlighted = isCurrent || (isCompleted && isLast);
        const lineActive = !isCancelled && index < currentIndex;

        return (
          <View key={step.status} style={styles.stepRow} accessible accessibilityLabel={`${step.label}${isCurrent ? ', etapa atual' : isDone ? ', concluída' : ''}`}>
            <View style={styles.stepRail}>
              <View style={styles.stepCircleWrap}>
                {isCurrent ? <PulseHalo /> : null}
                <View
                  style={[
                    styles.stepCircle,
                    isDone && styles.stepCircleDone,
                    isCurrent && styles.stepCircleCurrent,
                  ]}
                >
                  {isDone ? (
                    <Ionicons name="checkmark" size={16} color={colors.background} />
                  ) : isCurrent ? (
                    <View style={styles.stepCurrentDot} />
                  ) : (
                    <View style={styles.stepPendingDot} />
                  )}
                </View>
              </View>
              {!isLast ? <View style={[styles.stepLine, lineActive && styles.stepLineActive]} /> : null}
            </View>

            <View style={[styles.stepTexts, isCancelled && styles.stepTextsMuted]}>
              <Text style={[styles.stepLabel, isHighlighted && styles.stepLabelActive, !isDone && !isCurrent && styles.stepLabelPending]}>
                {step.label}
              </Text>
              {isHighlighted || isDone ? <Text style={styles.stepDescription}>{step.description}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ----------------------------------------- Resumo do pedido ----------------------------------------- */

function Summary({ order }: { order: OrderRecord }) {
  const paymentText =
    order.payment_method === 'cash' && order.change_for !== null
      ? `${paymentLabels.cash} (troco para ${formatCurrency(order.change_for)})`
      : paymentLabels[order.payment_method];

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Resumo do pedido</Text>

      {order.items.map((item, index) => (
        <View key={`${item.product_id}-${index}`} style={styles.itemRow}>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>
              {item.quantity}x {item.name}
            </Text>
            {item.options.length > 0 ? (
              <Text style={styles.itemDetail}>{item.options.map((option) => option.name).join(', ')}</Text>
            ) : null}
            {item.notes ? <Text style={styles.itemDetail}>Obs.: {item.notes}</Text> : null}
            <Text style={styles.itemUnit}>{formatCurrency(item.unit_price)} cada</Text>
          </View>
          <Text style={styles.itemSubtotal}>{formatCurrency(item.subtotal)}</Text>
        </View>
      ))}

      <View style={styles.divider} />

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Subtotal</Text>
        <Text style={styles.totalValue}>{formatCurrency(order.subtotal)}</Text>
      </View>
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Taxa de entrega</Text>
        <Text style={styles.totalValue}>{formatCurrency(order.delivery_fee)}</Text>
      </View>
      <View style={styles.totalRow}>
        <Text style={styles.grandLabel}>Total</Text>
        <Text style={styles.grandValue}>{formatCurrency(order.total)}</Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.infoBlock}>
        <Ionicons name="location-outline" size={20} color={colors.textMuted} />
        <View style={styles.infoTexts}>
          <Text style={styles.infoTitle}>Entrega para {order.customer_name}</Text>
          <Text style={styles.infoText}>{order.customer_address}</Text>
        </View>
      </View>

      <View style={styles.infoBlock}>
        <Ionicons name="card-outline" size={20} color={colors.textMuted} />
        <View style={styles.infoTexts}>
          <Text style={styles.infoTitle}>Pagamento</Text>
          <Text style={styles.infoText}>{paymentText}</Text>
        </View>
      </View>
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
  headerSpacer: {
    width: 40,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  centerText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
  messageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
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
  card: {
    padding: 16,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  cardLabel: {
    fontSize: 13,
    color: colors.textMuted,
  },
  code: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.primary,
  },
  date: {
    fontSize: 14,
    color: colors.text,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  liveDotOn: {
    backgroundColor: colors.primary,
  },
  liveText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
  },
  statusCardCancelled: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  statusIconCancelled: {
    backgroundColor: colors.textMuted,
  },
  statusTexts: {
    flex: 1,
    gap: 2,
  },
  statusLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  statusLabelCancelled: {
    color: colors.primary,
  },
  statusDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  sectionTitle: {
    marginBottom: 8,
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 14,
  },
  stepRail: {
    width: 28,
    alignItems: 'center',
  },
  stepCircleWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  stepCircleDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  stepCircleCurrent: {
    borderColor: colors.primary,
    backgroundColor: colors.background,
  },
  stepCurrentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  stepPendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  stepLine: {
    flex: 1,
    width: 2,
    minHeight: 24,
    backgroundColor: colors.border,
  },
  stepLineActive: {
    backgroundColor: colors.primary,
  },
  stepTexts: {
    flex: 1,
    gap: 2,
    paddingTop: 4,
    paddingBottom: 18,
  },
  stepTextsMuted: {
    opacity: 0.6,
  },
  stepLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  stepLabelActive: {
    color: colors.primary,
  },
  stepLabelPending: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  stepDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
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
  itemUnit: {
    fontSize: 13,
    color: colors.textMuted,
  },
  itemSubtotal: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
    backgroundColor: colors.border,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  totalValue: {
    fontSize: 14,
    color: colors.text,
  },
  grandLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  grandValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  infoBlock: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  infoTexts: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  chatButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  newOrderButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  newOrderText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
});