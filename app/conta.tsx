import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ORDER_STATUS_LABELS } from '@/constants/orderStatus';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useOpenOrder } from '@/hooks/useOpenOrder';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { buildSupportUrl, getDisplayName, getInitial } from '@/utils/support';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const { openOrder, loading: loadingOrder } = useOpenOrder(user?.id);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const openSupport = async () => {
    try {
      await Linking.openURL(buildSupportUrl(user));
    } catch {
      Alert.alert('Não foi possível abrir o WhatsApp', 'Verifique se ele está instalado e tente novamente.');
    }
  };

  const confirmSignOut = () => {
    Alert.alert('Sair da conta', 'Deseja realmente sair da sua conta? Os itens do carrinho serão mantidos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            router.replace('/');
          } catch {
            Alert.alert('Não foi possível sair', 'Tente novamente em instantes.');
          }
        },
      },
    ]);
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
        <Text style={styles.headerTitle}>Minha conta</Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        >
          {user ? (
            <>
              {/* Nome e e-mail */}
              <View style={styles.profile}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitial(user)}</Text>
                </View>
                <View style={styles.profileTexts}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {getDisplayName(user)}
                  </Text>
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                </View>
              </View>

              {/* Pedido em aberto (só aparece quando existe) */}
              {loadingOrder && !openOrder ? (
                <View style={styles.orderLoading}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : null}

              {openOrder ? (
                <View style={styles.orderCard}>
                  <View style={styles.orderTop}>
                    <View style={styles.orderPulse}>
                      <Ionicons name="receipt-outline" size={20} color={colors.background} />
                    </View>
                    <View style={styles.orderTexts}>
                      <Text style={styles.orderTitle}>Pedido em andamento</Text>
                      <Text style={styles.orderCode} selectable>
                        #{openOrder.verification_code}
                      </Text>
                    </View>
                    <Text style={styles.orderTotal}>{formatCurrency(openOrder.total)}</Text>
                  </View>

                  <View style={styles.orderStatusRow} accessibilityLiveRegion="polite">
                    <View style={styles.orderStatusDot} />
                    <Text style={styles.orderStatus}>{ORDER_STATUS_LABELS[openOrder.status]}</Text>
                    <Text style={styles.orderDate}>{formatDateTime(openOrder.created_at)}</Text>
                  </View>

                  <Pressable
                    onPress={() => router.push({ pathname: '/pedido/[id]', params: { id: openOrder.id } })}
                    style={({ pressed }) => [styles.orderButton, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Acompanhar pedido ${openOrder.verification_code}`}
                  >
                    <Text style={styles.orderButtonText}>Acompanhar pedido</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.background} />
                  </Pressable>
                </View>
              ) : null}

              {/* Opções */}
              <View style={styles.menu}>
                <MenuRow
                  icon="receipt-outline"
                  label="Histórico de pedidos"
                  onPress={() => router.push('/pedidos')}
                />
                <MenuRow icon="location-outline" label="Meus endereços" onPress={() => router.push('../enderecos')} />
                <MenuRow icon="logo-whatsapp" label="Ajuda / Suporte" onPress={openSupport} />
                <MenuRow icon="log-out-outline" label="Sair da conta" onPress={confirmSignOut} isLast isDestructive />
              </View>
            </>
          ) : (
            <>
              {/* Visitante */}
              <View style={styles.guest}>
                <View style={styles.guestIcon}>
                  <Ionicons name="person-circle-outline" size={56} color={colors.primary} />
                </View>
                <Text style={styles.guestTitle}>Olá! Que bom ter você aqui</Text>
                <Text style={styles.guestText}>
                  Entre ou crie sua conta para acompanhar pedidos e salvar seus endereços.
                </Text>
                <Pressable
                  onPress={() => router.push('/login')}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Entrar ou criar conta"
                >
                  <Text style={styles.primaryButtonText}>Entrar ou Criar Conta</Text>
                </Pressable>
              </View>

              <View style={styles.menu}>
                <MenuRow icon="logo-whatsapp" label="Ajuda / Suporte" onPress={openSupport} isLast />
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

/* ------------------------------------------------ Item do menu ------------------------------------------------ */

function MenuRow({
  icon,
  label,
  onPress,
  isLast = false,
  isDestructive = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  isLast?: boolean;
  isDestructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, !isLast && styles.rowDivider, pressed && styles.rowPressed]}
    >
      <View style={[styles.rowIcon, isDestructive && styles.rowIconDestructive]}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <Text style={[styles.rowLabel, isDestructive && styles.rowLabelDestructive]}>{label}</Text>
      {isDestructive ? null : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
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
  },
  content: {
    padding: 16,
    gap: 16,
  },
  pressed: {
    opacity: 0.85,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.background,
  },
  profileTexts: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  profileEmail: {
    fontSize: 14,
    color: colors.textMuted,
  },
  orderLoading: {
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderCard: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orderPulse: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  orderTexts: {
    flex: 1,
    gap: 1,
  },
  orderTitle: {
    fontSize: 13,
    color: colors.textMuted,
  },
  orderCode: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: colors.primary,
  },
  orderTotal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  orderStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  orderStatus: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  orderDate: {
    fontSize: 12,
    color: colors.textMuted,
  },
  orderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
  },
  orderButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.background,
  },
  menu: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  rowIconDestructive: {
    backgroundColor: colors.surface,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  rowLabelDestructive: {
    color: colors.primary,
    fontWeight: '700',
  },
  guest: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 24,
    paddingHorizontal: 8,
  },
  guestIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
  },
  guestText: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
    textAlign: 'center',
  },
  primaryButton: {
    alignSelf: 'stretch',
    marginTop: 8,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.background,
  },
});