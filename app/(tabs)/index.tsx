import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ALL_CATEGORIES_ID, CategoryList } from '@/components/CategoryList';
import { ProductCard } from '@/components/ProductCard';
import { store } from '@/constants/store';
import { colors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/hooks/useCatalog';
import type { Product } from '@/types/catalog';
import { formatCurrency, formatPrepTime, normalizeText } from '@/utils/format';
import { getInitial } from '@/utils/support';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { totalItems, subtotal } = useCart();
  const { user } = useAuth();
  const { categories, products, loading, refreshing, error, hasLoaded, refresh, retry } = useCatalog();

  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(ALL_CATEGORIES_ID);

  const isInitialLoading = loading && !hasLoaded;

  /** Só exibe categorias que têm produtos disponíveis (pausar todos os itens de uma categoria a esconde). */
  const visibleCategories = useMemo(
    () => categories.filter((category) => products.some((product) => product.categoryId === category.id)),
    [categories, products]
  );

  /** Se a categoria selecionada sumiu após uma atualização, volta para "Todos". */
  const activeCategoryId =
    selectedCategoryId === ALL_CATEGORIES_ID ||
    visibleCategories.some((category) => category.id === selectedCategoryId)
      ? selectedCategoryId
      : ALL_CATEGORIES_ID;

  /** Filtra por categoria e por texto (nome ou descrição), ignorando acentos e maiúsculas. */
  const filteredProducts = useMemo(() => {
    const normalizedQuery = normalizeText(query);

    return products.filter((product) => {
      const matchesCategory = activeCategoryId === ALL_CATEGORIES_ID || product.categoryId === activeCategoryId;
      if (!matchesCategory) return false;
      if (normalizedQuery.length === 0) return true;

      return (
        normalizeText(product.name).includes(normalizedQuery) ||
        normalizeText(product.description).includes(normalizedQuery)
      );
    });
  }, [products, query, activeCategoryId]);

  /** Abre a tela de detalhes, onde o cliente escolhe adicionais, observações e quantidade. */
  const handleProductPress = useCallback(
    (product: Product) => {
      router.push({ pathname: '/produto/[id]', params: { id: product.id } });
    },
    [router]
  );

  const renderItem = useCallback<ListRenderItem<Product>>(
    ({ item }) => <ProductCard product={item} onPress={handleProductPress} />,
    [handleProductPress]
  );

  const hasActiveFilter = query.trim().length > 0 || activeCategoryId !== ALL_CATEGORIES_ID;

  const clearFilters = () => {
    setQuery('');
    setSelectedCategoryId(ALL_CATEGORIES_ID);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Cabeçalho da loja + minha conta */}
      <View style={styles.header}>
        <View style={styles.logo}>
          <Ionicons name="storefront" size={22} color={colors.background} />
        </View>

        <View style={styles.storeInfo}>
          <Text style={styles.storeName} numberOfLines={1}>
            {store.name}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="star" size={13} color={colors.primary} />
            <Text style={styles.metaStrong}>{store.rating.toFixed(1).replace('.', ',')}</Text>
            <Ionicons name="time-outline" size={13} color={colors.textMuted} style={styles.metaIconGap} />
            <Text style={styles.meta}>{formatPrepTime(store.deliveryTime)}</Text>
            <Ionicons name="bicycle-outline" size={14} color={colors.textMuted} style={styles.metaIconGap} />
            <Text style={styles.meta}>{formatCurrency(store.deliveryFee)}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/conta')}
          hitSlop={8}
          style={styles.accountButton}
          accessibilityRole="button"
          accessibilityLabel={user ? 'Abrir minha conta' : 'Abrir minha conta, você não está logado'}
        >
          <Ionicons name="person-circle-outline" size={32} color={colors.text} />
          {user ? (
            <View style={styles.accountBadge}>
              <Text style={styles.accountBadgeText}>{getInitial(user)}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Busca em tempo real */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar no cardápio"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          onSubmitEditing={Keyboard.dismiss}
          accessibilityLabel="Buscar produtos"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Limpar busca"
          >
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Filtro por categoria */}
      <View style={styles.categories}>
        <CategoryList
          categories={visibleCategories}
          selectedCategoryId={activeCategoryId}
          onSelectCategory={setSelectedCategoryId}
        />
      </View>

      {/* Listagem */}
      {isInitialLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Carregando cardápio...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={[
            filteredProducts.length === 0 ? styles.emptyContainer : undefined,
            { paddingBottom: totalItems > 0 ? 96 : 24 },
          ]}
          ListHeaderComponent={
            <>
              {error && hasLoaded ? (
                <View style={styles.banner}>
                  <Ionicons name="cloud-offline-outline" size={18} color={colors.primary} />
                  <Text style={styles.bannerText}>
                    Não foi possível atualizar. Exibindo a última versão do cardápio.
                  </Text>
                </View>
              ) : null}
              {filteredProducts.length > 0 ? (
                <Text style={styles.resultsTitle}>
                  {hasActiveFilter
                    ? `${filteredProducts.length} ${filteredProducts.length === 1 ? 'resultado' : 'resultados'}`
                    : 'Cardápio'}
                </Text>
              ) : null}
            </>
          }
          ListEmptyComponent={
            error && !hasLoaded ? (
              <View style={styles.empty}>
                <Ionicons name="cloud-offline-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Cardápio indisponível</Text>
                <Text style={styles.emptyText}>{error}</Text>
                <Pressable
                  onPress={retry}
                  style={styles.emptyButton}
                  accessibilityRole="button"
                  accessibilityLabel="Tentar novamente"
                >
                  <Text style={styles.emptyButtonText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : products.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="restaurant-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Nenhum produto disponível agora</Text>
                <Text style={styles.emptyText}>Puxe a tela para baixo para atualizar o cardápio.</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <Ionicons name="search-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Nenhum produto encontrado</Text>
                <Text style={styles.emptyText}>Tente outro termo ou escolha outra categoria.</Text>
                <Pressable
                  onPress={clearFilters}
                  style={styles.emptyButton}
                  accessibilityRole="button"
                  accessibilityLabel="Limpar filtros"
                >
                  <Text style={styles.emptyButtonText}>Limpar filtros</Text>
                </Pressable>
              </View>
            )
          }
        />
      )}

      {/* Barra flutuante do carrinho: sempre à mão quando há itens */}
      {totalItems > 0 ? (
        <Pressable
          onPress={() => router.push('/carrinho')}
          style={({ pressed }) => [styles.cartBar, pressed && styles.cartBarPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Ver carrinho, ${totalItems} ${totalItems === 1 ? 'item' : 'itens'}, ${formatCurrency(subtotal)}`}
        >
          <View style={styles.cartBarLeft}>
            <View style={styles.cartBarCount}>
              <Text style={styles.cartBarCountText}>{totalItems > 99 ? '99+' : totalItems}</Text>
            </View>
            <Text style={styles.cartBarText}>Ver carrinho</Text>
          </View>
          <Text style={styles.cartBarText}>{formatCurrency(subtotal)}</Text>
        </Pressable>
      ) : null}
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
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  storeInfo: {
    flex: 1,
    gap: 2,
  },
  storeName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metaIconGap: {
    marginLeft: 8,
  },
  metaStrong: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  meta: {
    fontSize: 13,
    color: colors.textMuted,
  },
  accountButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 3,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
  },
  accountBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.background,
  },
  cartBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 26,
    backgroundColor: colors.primary,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  cartBarPressed: {
    opacity: 0.88,
  },
  cartBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartBarCount: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 6,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  cartBarCountText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  cartBarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.background,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: colors.text,
  },
  categories: {
    paddingVertical: 12,
  },
  resultsTitle: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 4,
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.background,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
  },
});