import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isOpenStatus, ORDER_STATUS_LABELS } from '@/constants/orderStatus';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { fetchOrderHistory, OrderError } from '@/services/orderService';
import type { OrderSummary } from '@/types/order';
import { formatCurrency, formatDateTime } from '@/utils/format';

export default function OrderHistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (!userId) return;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);

      try {
        const history = await fetchOrderHistory(userId);
        if (!mountedRef.current) return;
        setOrders(history);
        setError(null);
      } catch (loadError) {
        if (!mountedRef.current) return;
        if (mode !== 'silent') {
          setError(loadError instanceof OrderError ? loadError.message : 'Não foi possível carregar seus pedidos.');
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [userId]
  );

  // Recarrega sempre que a tela volta ao foco (ex.: depois de acompanhar um pedido).
  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;
      if (!userId) {
        setLoading(false);
        return;
      }
      void load(orders.length === 0 ? 'initial' : 'silent');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authLoading, userId, load])
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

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
        <Text style={styles.headerTitle}>Histórico de pedidos</Text>
        <View style={styles.headerSpacer} />
      </View>

      {authLoading || (loading && userId) ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !userId ? (
        <Message
          icon="person-circle-outline"
          title="Entre para ver seus pedidos"
          text="Faça login para acompanhar o histórico dos seus pedidos."
          actionLabel="Entrar"
          onAction={() => router.push('/login')}
        />
      ) : error && orders.length === 0 ? (
        <Message
          icon="cloud-offline-outline"
          title="Não foi possível carregar"
          text={error}
          actionLabel="Tentar novamente"
          onAction={() => load('initial')}
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            orders.length === 0 && styles.emptyContainer,
            { paddingBottom: insets.bottom + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load('refresh')}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <Message
              icon="receipt-outline"
              title="Nenhum pedido ainda"
              text="Quando você fizer um pedido, ele aparece aqui."
              actionLabel="Ver cardápio"
              onAction={() => router.replace('/')}
            />
          }
          renderItem={({ item }) => <OrderRow order={item} onPress={() => router.push({ pathname: '/pedido/[id]', params: { id: item.id } })} />}
        />
      )}
    </View>
  );
}

/* ------------------------------------------------- Linha de pedido ------------------------------------------------- */

function OrderRow({ order, onPress }: { order: OrderSummary; onPress: () => void }) {
  const isCancelled = order.status === 'cancelado';
  const isOpen = isOpenStatus(order.status);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Pedido ${order.verification_code}, ${ORDER_STATUS_LABELS[order.status]}, ${formatCurrency(order.total)}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.cardTop}>
        <Text style={styles.code}>#{order.verification_code}</Text>
        <Text style={styles.total}>{formatCurrency(order.total)}</Text>
      </View>

      <View style={styles.cardBottom}>
        <View style={[styles.pill, isOpen && styles.pillOpen, isCancelled && styles.pillCancelled]}>
          <Text style={[styles.pillText, isOpen && styles.pillTextOpen, isCancelled && styles.pillTextCancelled]}>
            {ORDER_STATUS_LABELS[order.status]}
          </Text>
        </View>
        <Text style={styles.date}>{formatDateTime(order.created_at)}</Text>
      </View>
    </Pressable>
  );
}

function Message({
  icon,
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon: 'person-circle-outline' | 'cloud-offline-outline' | 'receipt-outline';
  title: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={48} color={colors.textMuted} />
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.messageText}>{text}</Text>
      <Pressable onPress={onAction} style={styles.messageButton} accessibilityRole="button" accessibilityLabel={actionLabel}>
        <Text style={styles.messageButtonText}>{actionLabel}</Text>
      </Pressable>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  cardPressed: {
    backgroundColor: colors.surface,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: colors.text,
  },
  total: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  pillOpen: {
    backgroundColor: colors.primarySoft,
  },
  pillCancelled: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  pillTextOpen: {
    color: colors.primary,
  },
  pillTextCancelled: {
    color: colors.primary,
  },
  date: {
    fontSize: 12,
    color: colors.textMuted,
  },
  messageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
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
});