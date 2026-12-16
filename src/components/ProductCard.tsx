import { Ionicons } from '@expo/vector-icons';
import { memo, useState, type ComponentProps } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import type { BadgeType, Product } from '@/types/catalog';
import { formatCurrency, formatPrepTime } from '@/utils/format';

type IconName = ComponentProps<typeof Ionicons>['name'];

const badgeIcons: Record<BadgeType, IconName> = {
  popular: 'flame',
  new: 'sparkles',
  promo: 'pricetag',
  chef: 'ribbon',
  vegetarian: 'leaf',
};

interface ProductCardProps {
  product: Product;
  onPress: (product: Product) => void;
}

function ProductCardComponent({ product, onPress }: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const hasPromotion =
    product.promotionalPrice !== undefined && product.promotionalPrice < product.price;
  const discountPercent = hasPromotion
    ? Math.round((1 - (product.promotionalPrice as number) / product.price) * 100)
    : 0;

  return (
    <Pressable
      onPress={() => onPress(product)}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatCurrency(product.promotionalPrice ?? product.price)}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.info}>
        {product.badge ? (
          <View style={styles.badge}>
            <Ionicons name={badgeIcons[product.badge.type]} size={12} color={colors.primary} />
            <Text style={styles.badgeText}>{product.badge.label}</Text>
          </View>
        ) : null}

        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        <Text style={styles.description} numberOfLines={2}>
          {product.description}
        </Text>

        <View style={styles.prepRow}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={styles.prepText}>{formatPrepTime(product.prepTime)}</Text>
        </View>

        <View style={styles.priceRow}>
          {hasPromotion ? (
            <>
              <Text style={styles.promoPrice}>{formatCurrency(product.promotionalPrice as number)}</Text>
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

      {imageFailed ? (
        <View style={[styles.image, styles.imageFallback]}>
          <Ionicons name="restaurant-outline" size={32} color={colors.textMuted} />
        </View>
      ) : (
        <Image
          source={{ uri: product.imageUrl }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
          accessibilityIgnoresInvertColors
        />
      )}
    </Pressable>
  );
}

export const ProductCard = memo(ProductCardComponent);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cardPressed: {
    backgroundColor: colors.surface,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
    marginBottom: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  prepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  prepText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  promoPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  originalPrice: {
    fontSize: 13,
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
    fontSize: 11,
    fontWeight: '700',
    color: colors.background,
  },
  image: {
    width: 112,
    height: 112,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  imageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
