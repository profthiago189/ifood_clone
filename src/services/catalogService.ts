import { supabase } from '@/lib/supabase';
import type {
    BadgeType,
    Category,
    Product,
    ProductBadge,
    ProductOption,
    ProductOptionGroup,
} from '@/types/catalog';
import type { CategoryRow, ProductRow } from '@/types/database';

const BADGE_TYPES: readonly BadgeType[] = ['popular', 'new', 'promo', 'chef', 'vegetarian'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBadgeType(value: string): value is BadgeType {
  return (BADGE_TYPES as readonly string[]).includes(value);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  const base = Number.isFinite(parsed) ? parsed : fallback;
  return Math.min(max, Math.max(min, Math.round(base)));
}

/**
 * Converte o JSON `option_groups` em grupos tipados. Como esse JSON é editado à mão no painel,
 * entradas malformadas são ignoradas (em vez de derrubar o app) e limites inconsistentes são corrigidos.
 */
export function parseOptionGroups(value: unknown): ProductOptionGroup[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((rawGroup, groupIndex): ProductOptionGroup[] => {
    if (!isRecord(rawGroup) || typeof rawGroup.title !== 'string' || !Array.isArray(rawGroup.options)) {
      return [];
    }

    const options = rawGroup.options.flatMap((rawOption, optionIndex): ProductOption[] => {
      if (!isRecord(rawOption) || typeof rawOption.name !== 'string') return [];
      const price = Number(rawOption.price ?? 0);
      return [
        {
          id: String(rawOption.id ?? `option-${optionIndex}`),
          name: rawOption.name,
          price: Number.isFinite(price) && price > 0 ? price : 0,
        },
      ];
    });

    if (options.length === 0) return [];

    const required = rawGroup.required === true;
    const maxSelect = clampInt(rawGroup.maxSelect, 1, options.length, 1);
    const minSelect = clampInt(rawGroup.minSelect, required ? 1 : 0, maxSelect, required ? 1 : 0);

    return [
      {
        id: String(rawGroup.id ?? `group-${groupIndex}`),
        title: rawGroup.title,
        description: typeof rawGroup.description === 'string' ? rawGroup.description : undefined,
        required,
        minSelect,
        maxSelect,
        options,
      },
    ];
  });
}

function mapCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, emoji: row.emoji };
}

function mapProduct(row: ProductRow): Product {
  const price = Number(row.price);
  const promotional = row.promotional_price === null ? undefined : Number(row.promotional_price);

  const badge: ProductBadge | undefined =
    row.badge_type && row.badge_label && isBadgeType(row.badge_type)
      ? { type: row.badge_type, label: row.badge_label }
      : undefined;

  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description ?? '',
    price,
    promotionalPrice:
      promotional !== undefined && Number.isFinite(promotional) && promotional < price ? promotional : undefined,
    imageUrl: row.image_url ?? '',
    prepTime: { minMinutes: row.prep_time_min, maxMinutes: Math.max(row.prep_time_min, row.prep_time_max) },
    badge,
    optionGroups: parseOptionGroups(row.option_groups),
  };
}

export interface CatalogData {
  categories: Category[];
  products: Product[];
}

/** Busca categorias e produtos disponíveis (`is_available = true`) já ordenados. */
export async function fetchCatalog(): Promise<CatalogData> {
  const [categoriesResult, productsResult] = await Promise.all([
    supabase.from('categories').select('id, name, emoji, sort_order').order('sort_order', { ascending: true }),
    supabase
      .from('products')
      .select('*')
      .eq('is_available', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
  ]);

  if (categoriesResult.error) throw categoriesResult.error;
  if (productsResult.error) throw productsResult.error;

  return {
    categories: ((categoriesResult.data ?? []) as CategoryRow[]).map(mapCategory),
    products: ((productsResult.data ?? []) as ProductRow[]).map(mapProduct),
  };
}