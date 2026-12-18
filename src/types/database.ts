/** Linhas como vêm do Supabase (snake_case). Convertidas para os tipos do app em `catalogService.ts`. */

export interface CategoryRow {
  id: string;
  name: string;
  emoji: string;
  sort_order: number;
}

export interface ProductRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  /** `numeric` do Postgres: normalmente chega como number, mas tratamos string por segurança. */
  price: number | string;
  promotional_price: number | string | null;
  image_url: string | null;
  prep_time_min: number;
  prep_time_max: number;
  badge_type: string | null;
  badge_label: string | null;
  /** JSON livre editado no painel: validado em `parseOptionGroups`. */
  option_groups: unknown;
  is_available: boolean;
  sort_order: number;
}