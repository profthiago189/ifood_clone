import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuantityStepper } from '@/components/QuantityStepper';
import { colors } from '@/constants/theme';
import { MAX_ITEM_QUANTITY, useCart } from '@/context/CartContext';
import { useCatalog } from '@/hooks/useCatalog';
import type { Product, ProductOption, ProductOptionGroup, SelectedOption } from '@/types/catalog';
import { formatCurrency, formatPrepTime } from '@/utils/format';

const NOTES_MAX_LENGTH = 140;

/** Mapa grupo -> ids das opções escolhidas. */
type Selections = Record<string, string[]>;

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getProductById, loading, hasLoaded } = useCatalog();

  // Abrir o link do produto diretamente (sem passar pela Home) também dispara o carregamento.
  if (loading && !hasLoaded) {
    return <ProductLoading />;
  }

  const product = getProductById(id);
  if (!product) {
    return <ProductNotFound />;
  }

  return <ProductDetails product={product} />;
}

/* --------------------------------------------- Carregando ------------------------------------------- */

function ProductLoading() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.notFound}>
      <BackButton onPress={() => router.back()} style={{ top: insets.top + 8 }} />
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.notFoundText}>Carregando produto...</Text>
    </View>
  );
}

/* ------------------------------------------ Não encontrado ------------------------------------------ */

function ProductNotFound() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.notFound, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]}>
      <BackButton onPress={() => router.back()} style={{ top: insets.top + 8 }} />
      <Ionicons name="alert-circle-outline" size={48} color={colors.textMuted} />
      <Text style={styles.notFoundTitle}>Produto não encontrado</Text>
      <Text style={styles.notFoundText}>Ele pode ter saído do cardápio ou estar indisponível no momento. Volte e escolha outro item.</Text>
    </View>
  );
}

/* ------------------------------------------------ Detalhes ------------------------------------------- */

function ProductDetails({ product }: { product: Product }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addItem } = useCart();

  const [selections, setSelections] = useState<Selections>({});
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [imageFailed, setImageFailed] = useState(false);

  const hasPromotion =
    product.promotionalPrice !== undefined && product.promotionalPrice < product.price;
  const basePrice = product.promotionalPrice ?? product.price;
  const discountPercent = hasPromotion ? Math.round((1 - basePrice / product.price) * 100) : 0;

  /** Opções escolhidas, na ordem dos grupos, já no formato usado pelo carrinho. */
  const selectedOptions = useMemo<SelectedOption[]>(() => {
    return product.optionGroups.flatMap((group) =>
      group.options
        .filter((option) => (selections[group.id] ?? []).includes(option.id))
        .map((option) => ({
          groupId: group.id,
          optionId: option.id,
          name: option.name,
          price: option.price,
        }))
    );
  }, [product.optionGroups, selections]);

  const optionsPrice = selectedOptions.reduce((sum, option) => sum + option.price, 0);
  const unitPrice = basePrice + optionsPrice;
  const totalPrice = unitPrice * quantity;

  /** Grupos que ainda não atingiram o mínimo de escolhas. */
  const pendingGroups = product.optionGroups.filter(
    (group) => (selections[group.id]?.length ?? 0) < group.minSelect
  );
  const isValid = pendingGroups.length === 0;

  const toggleOption = (group: ProductOptionGroup, option: ProductOption) => {
    setSelections((previous) => {
      const current = previous[group.id] ?? [];
      const isSelected = current.includes(option.id);

      // Radio: escolher outra opção substitui a atual; opcionais podem ser desmarcadas.
      if (group.maxSelect === 1) {
        if (isSelected) {
          return group.minSelect >= 1 ? previous : { ...previous, [group.id]: [] };
        }
        return { ...previous, [group.id]: [option.id] };
      }

      // Checkbox: marca/desmarca respeitando o limite máximo do grupo.
      if (isSelected) {
        return { ...previous, [group.id]: current.filter((optionId) => optionId !== option.id) };
      }
      if (current.length >= group.maxSelect) {
        return previous;
      }
      return { ...previous, [group.id]: [...current, option.id] };
    });
  };

  const handleAdd = () => {
    if (!isValid) return;
    addItem({ product, quantity, selectedOptions, notes });
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* Imagem grande + botão flutuante de voltar */}
        <View>
          {imageFailed || !product.imageUrl ? (
            <View style={[styles.hero, styles.heroFallback]}>
              <Ionicons name="restaurant-outline" size={56} color={colors.textMuted} />
            </View>
          ) : (
            <Image
              source={{ uri: product.imageUrl.replace('w=400', 'w=900') }}
              style={styles.hero}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
              accessibilityIgnoresInvertColors
            />
          )}
          <BackButton onPress={() => router.back()} style={{ top: insets.top + 8 }} />
        </View>

        {/* Título, descrição, tempo e preços */}
        <View style={styles.section}>
          {product.badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{product.badge.label}</Text>
            </View>
          ) : null}

          <Text style={styles.title}>{product.name}</Text>
          <Text style={styles.description}>{product.description}</Text>

          <View style={styles.prepRow}>
            <Ionicons name="time-outline" size={16} color={colors.textMuted} />
            <Text style={styles.prepText}>Preparo em {formatPrepTime(product.prepTime)}</Text>
          </View>

          <View style={styles.priceRow}>
            {hasPromotion ? (
              <>
                <Text style={styles.promoPrice}>{formatCurrency(basePrice)}</Text>
                <Text style={styles.originalPrice}>{formatCurrency(product.price)}</Text>
                <View style={styles.discountTag}>
                  <Text style={styles.discountText}>-{discountPercent}%</Text>
                </View>
              </>
            ) : (
              <Text style={styles.price}>{formatCurrency(product.price)}</Text>
            )}
          </View>
        </View>

        {/* Grupos de opções / adicionais */}
        {product.optionGroups.map((group) => {
          const selectedIds = selections[group.id] ?? [];
          const isMet = selectedIds.length >= group.minSelect;
          const isRadio = group.maxSelect === 1;
          const limitReached = !isRadio && selectedIds.length >= group.maxSelect;

          return (
            <View key={group.id} style={styles.group}>
              <View style={styles.groupHeader}>
                <View style={styles.groupTitles}>
                  <Text style={styles.groupTitle}>{group.title}</Text>
                  {group.description ? <Text style={styles.groupDescription}>{group.description}</Text> : null}
                </View>

                {group.required ? (
                  <View style={[styles.requiredTag, isMet && styles.requiredTagMet]}>
                    {isMet ? <Ionicons name="checkmark" size={12} color={colors.textMuted} /> : null}
                    <Text style={[styles.requiredText, isMet && styles.requiredTextMet]}>Obrigatório</Text>
                  </View>
                ) : !isRadio ? (
                  <Text style={styles.counter}>
                    {selectedIds.length}/{group.maxSelect}
                  </Text>
                ) : null}
              </View>

              {group.options.map((option) => {
                const isSelected = selectedIds.includes(option.id);
                const isDisabled = !isRadio && limitReached && !isSelected;
                const iconName = isRadio
                  ? isSelected
                    ? 'radio-button-on'
                    : 'radio-button-off'
                  : isSelected
                    ? 'checkbox'
                    : 'square-outline';

                return (
                  <Pressable
                    key={option.id}
                    onPress={() => toggleOption(group, option)}
                    disabled={isDisabled}
                    accessibilityRole={isRadio ? 'radio' : 'checkbox'}
                    accessibilityState={{ checked: isSelected, disabled: isDisabled }}
                    style={({ pressed }) => [styles.optionRow, pressed && styles.optionPressed]}
                  >
                    <View style={styles.optionTexts}>
                      <Text style={[styles.optionName, isDisabled && styles.optionDisabled]}>{option.name}</Text>
                      {option.price > 0 ? (
                        <Text style={[styles.optionPrice, isDisabled && styles.optionDisabled]}>
                          + {formatCurrency(option.price)}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons
                      name={iconName}
                      size={24}
                      color={isSelected ? colors.primary : isDisabled ? colors.border : colors.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          );
        })}

        {/* Observações */}
        <View style={styles.section}>
          <View style={styles.notesHeader}>
            <Text style={styles.groupTitle}>Alguma observação?</Text>
            <Text style={styles.counter}>
              {notes.length}/{NOTES_MAX_LENGTH}
            </Text>
          </View>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Ex.: sem cebola, molho à parte"
            placeholderTextColor={colors.textMuted}
            style={styles.notesInput}
            multiline
            maxLength={NOTES_MAX_LENGTH}
            textAlignVertical="top"
            accessibilityLabel="Observações do pedido"
          />
        </View>
      </ScrollView>

      {/* Barra fixa no rodapé */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {!isValid ? (
          <Text style={styles.footerHint} numberOfLines={1}>
            Escolha: {pendingGroups.map((group) => group.title.toLowerCase()).join(', ')}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <QuantityStepper value={quantity} onChange={setQuantity} min={1} max={MAX_ITEM_QUANTITY} />

          <Pressable
            onPress={handleAdd}
            disabled={!isValid}
            accessibilityRole="button"
            accessibilityState={{ disabled: !isValid }}
            accessibilityLabel={`Adicionar ao carrinho, ${formatCurrency(totalPrice)}`}
            style={({ pressed }) => [
              styles.addButton,
              !isValid && styles.addButtonDisabled,
              pressed && isValid && styles.addButtonPressed,
            ]}
          >
            <Text style={styles.addButtonText}>Adicionar</Text>
            <Text style={styles.addButtonText}>{formatCurrency(totalPrice)}</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/* ---------------------------------------------- Botão voltar ----------------------------------------- */

function BackButton({ onPress, style }: { onPress: () => void; style?: { top: number } }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={[styles.backButton, style]}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
    >
      <Ionicons name="arrow-back" size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  hero: {
    width: '100%',
    height: 280,
    backgroundColor: colors.surface,
  },
  heroFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 8,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
  },
  prepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prepText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  price: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  promoPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  originalPrice: {
    fontSize: 15,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  discountTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  discountText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.background,
  },
  group: {
    marginTop: 16,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
  },
  groupTitles: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  groupDescription: {
    fontSize: 13,
    color: colors.textMuted,
  },
  requiredTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  requiredTagMet: {
    backgroundColor: colors.border,
  },
  requiredText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.background,
  },
  requiredTextMet: {
    color: colors.textMuted,
  },
  counter: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionPressed: {
    backgroundColor: colors.surface,
  },
  optionTexts: {
    flex: 1,
    gap: 2,
  },
  optionName: {
    fontSize: 15,
    color: colors.text,
  },
  optionPrice: {
    fontSize: 13,
    color: colors.textMuted,
  },
  optionDisabled: {
    color: colors.border,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notesInput: {
    minHeight: 84,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    fontSize: 15,
    color: colors.text,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footerHint: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  addButtonPressed: {
    opacity: 0.85,
  },
  addButtonDisabled: {
    backgroundColor: colors.border,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.background,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 32,
    backgroundColor: colors.background,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  notFoundText: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
});