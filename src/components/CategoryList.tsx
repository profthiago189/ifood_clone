import { memo, useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, type ListRenderItem } from 'react-native';

import { colors } from '@/constants/theme';
import type { Category } from '@/types/catalog';

/** Valor de `selectedCategoryId` que representa "sem filtro". */
export const ALL_CATEGORIES_ID = 'all';

interface CategoryListProps {
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

const allCategory: Category = { id: ALL_CATEGORIES_ID, name: 'Todos', emoji: '✨' };

function CategoryListComponent({ categories, selectedCategoryId, onSelectCategory }: CategoryListProps) {
  const data = [allCategory, ...categories];

  const renderItem = useCallback<ListRenderItem<Category>>(
    ({ item }) => {
      const isActive = item.id === selectedCategoryId;

      return (
        <Pressable
          onPress={() => onSelectCategory(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`Filtrar por ${item.name}`}
          accessibilityState={{ selected: isActive }}
          style={({ pressed }) => [
            styles.chip,
            isActive && styles.chipActive,
            pressed && styles.chipPressed,
          ]}
        >
          <Text style={styles.emoji}>{item.emoji}</Text>
          <Text style={[styles.label, isActive && styles.labelActive]}>{item.name}</Text>
        </Pressable>
      );
    },
    [selectedCategoryId, onSelectCategory]
  );

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      extraData={selectedCategoryId}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
    />
  );
}

export const CategoryList = memo(CategoryListComponent);

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipPressed: {
    opacity: 0.8,
  },
  emoji: {
    fontSize: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  labelActive: {
    color: colors.background,
  },
});
