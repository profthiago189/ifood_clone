import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuantityStepper } from '@/components/QuantityStepper';
import { colors } from '@/constants/theme';
import { useCart } from '@/context/CartContext';
import { store } from '@/data/mockData';
import { formatCurrency } from '@/utils/format';

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { items, subtotal, deliveryFee, total, updateQuantity, clearCart } = useCart();

  const belowMinimum = subtotal < store.minimumOrder;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Carrinho</Text>
        {items.length > 0 ? (
          <Pressable onPress={clearCart} hitSlop={8} accessibilityRole="button" accessibilityLabel="Esvaziar carrinho">
            <Text style={styles.clear}>Esvaziar</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="bag-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Seu carrinho está vazio</Text>
            <Text style={styles.emptyText}>Escolha um produto na vitrine para começar o pedido.</Text>
            <Pressable
              onPress={() => router.navigate('/')}
              style={styles.emptyButton}
              accessibilityRole="button"
              accessibilityLabel="Ver cardápio"
            >
              <Text style={styles.emptyButtonText}>Ver cardápio</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <Text style={styles.itemName}>{item.product.name}</Text>
              {item.selectedOptions.length > 0 ? (
                <Text style={styles.itemDetail}>{item.selectedOptions.map((option) => option.name).join(', ')}</Text>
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
        )}
      />

      {items.length > 0 ? (
        <View style={styles.footer}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Taxa de entrega</Text>
            <Text style={styles.summaryValue}>{formatCurrency(deliveryFee)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
          </View>

          {belowMinimum ? (
            <Text style={styles.minimumHint}>Pedido mínimo de {formatCurrency(store.minimumOrder)} em itens.</Text>
          ) : null}

          {/* O checkout (endereço e pagamento) será implementado na próxima etapa. */}
          <Pressable
            disabled={belowMinimum}
            style={[styles.checkoutButton, belowMinimum && styles.checkoutDisabled]}
            accessibilityRole="button"
            accessibilityState={{ disabled: belowMinimum }}
            accessibilityLabel="Continuar para o pagamento"
          >
            <Text style={styles.checkoutText}>Continuar</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  clear: { fontSize: 14, fontWeight: '700', color: colors.primary },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 8, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  emptyButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  emptyButtonText: { fontSize: 14, fontWeight: '700', color: colors.background },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowInfo: { flex: 1, gap: 2 },
  itemName: { fontSize: 15, fontWeight: '700', color: colors.text },
  itemDetail: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  itemPrice: { marginTop: 4, fontSize: 14, fontWeight: '600', color: colors.text },
  footer: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 14, color: colors.textMuted },
  summaryValue: { fontSize: 14, color: colors.text },
  totalLabel: { fontSize: 17, fontWeight: '800', color: colors.text },
  totalValue: { fontSize: 17, fontWeight: '800', color: colors.text },
  minimumHint: { fontSize: 13, fontWeight: '600', color: colors.primary },
  checkoutButton: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  checkoutDisabled: { backgroundColor: colors.border },
  checkoutText: { fontSize: 16, fontWeight: '800', color: colors.background },
});