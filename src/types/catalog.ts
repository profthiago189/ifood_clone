/**
 * Tipagens centrais do catálogo e do carrinho.
 * Todos os valores monetários são números em reais (ex.: 29.9 = R$ 29,90).
 */

/** Categoria exibida no carrossel horizontal da vitrine. */
export interface Category {
  id: string;
  name: string;
  /** Emoji usado como ícone da categoria. */
  emoji: string;
}

/** Tipos de selo de destaque que um produto pode exibir. */
export type BadgeType = 'popular' | 'new' | 'promo' | 'chef' | 'vegetarian';

export interface ProductBadge {
  type: BadgeType;
  /** Texto exibido no selo (ex.: "Mais pedido"). */
  label: string;
}

/** Faixa de tempo de preparo, em minutos. */
export interface PrepTime {
  minMinutes: number;
  maxMinutes: number;
}

/** Uma opção/adicional dentro de um grupo (ex.: "Bacon extra" por R$ 4,00). */
export interface ProductOption {
  id: string;
  name: string;
  /** Valor somado ao preço do produto; 0 para opções sem custo. */
  price: number;
}

/** Grupo de opções (ex.: "Ponto da carne", "Adicionais"). */
export interface ProductOptionGroup {
  id: string;
  title: string;
  description?: string;
  /** Se verdadeiro, o cliente precisa escolher ao menos `minSelect` opções. */
  required: boolean;
  minSelect: number;
  maxSelect: number;
  options: ProductOption[];
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  /** Preço cheio. */
  price: number;
  /** Preço promocional; quando presente, deve ser menor que `price`. */
  promotionalPrice?: number;
  imageUrl: string;
  prepTime: PrepTime;
  badge?: ProductBadge;
  optionGroups: ProductOptionGroup[];
}

/** Informações da loja exibidas no cabeçalho. */
export interface Store {
  id: string;
  name: string;
  rating: number;
  deliveryTime: PrepTime;
  deliveryFee: number;
  minimumOrder: number;
}

/** Opção escolhida pelo cliente, com o grupo ao qual pertence. */
export interface SelectedOption {
  groupId: string;
  optionId: string;
  name: string;
  price: number;
}

/** Item dentro do carrinho. */
export interface CartItem {
  /** Identificador único da linha do carrinho (não é o id do produto). */
  id: string;
  product: Product;
  quantity: number;
  selectedOptions: SelectedOption[];
  /** Observação livre do cliente (ex.: "sem cebola"). */
  notes?: string;
  /** Preço de uma unidade já com adicionais. */
  unitPrice: number;
  /** unitPrice * quantity. */
  totalPrice: number;
}
