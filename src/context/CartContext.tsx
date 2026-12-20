import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { store } from '@/constants/store';
import type { CartItem, Product, SelectedOption } from '@/types/catalog';

/** Taxa de entrega fixa, cobrada apenas quando há itens no carrinho. */
export const DELIVERY_FEE = store.deliveryFee;

/** Limite de unidades por linha do carrinho. */
export const MAX_ITEM_QUANTITY = 99;

/** Dados necessários para adicionar um item ao carrinho. */
export interface AddItemInput {
  product: Product;
  quantity: number;
  selectedOptions: SelectedOption[];
  /** Observação livre do cliente (ex.: "sem cebola"). */
  notes?: string;
}

interface CartContextValue {
  items: CartItem[];
  /** Soma das quantidades de todos os itens (contador do ícone do carrinho). */
  totalItems: number;
  /** Soma dos itens, sem taxa de entrega. */
  subtotal: number;
  /** Taxa de entrega aplicada (0 quando o carrinho está vazio). */
  deliveryFee: number;
  /** subtotal + deliveryFee. */
  total: number;
  addItem: (input: AddItemInput) => void;
  /** Define a quantidade de uma linha; valores menores ou iguais a 0 removem o item. */
  updateQuantity: (cartItemId: string, quantity: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

/**
 * Identifica uma linha do carrinho: mesmo produto + mesmas opções + mesma observação
 * resultam no mesmo id e, portanto, são agrupados somando as quantidades.
 */
function buildCartItemId(productId: string, options: SelectedOption[], notes?: string): string {
  const optionsKey = options
    .map((option) => `${option.groupId}:${option.optionId}`)
    .sort()
    .join('|');
  return `${productId}__${optionsKey}__${(notes ?? '').trim().toLowerCase()}`;
}

function clampQuantity(quantity: number): number {
  return Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(quantity)));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = useCallback(({ product, quantity, selectedOptions, notes }: AddItemInput) => {
    const cleanNotes = notes?.trim() ? notes.trim() : undefined;
    const optionsPrice = selectedOptions.reduce((sum, option) => sum + option.price, 0);
    const unitPrice = (product.promotionalPrice ?? product.price) + optionsPrice;
    const id = buildCartItemId(product.id, selectedOptions, cleanNotes);

    setItems((current) => {
      const existing = current.find((item) => item.id === id);

      if (existing) {
        const newQuantity = clampQuantity(existing.quantity + quantity);
        return current.map((item) =>
          item.id === id
            ? { ...item, quantity: newQuantity, totalPrice: newQuantity * item.unitPrice }
            : item
        );
      }

      const safeQuantity = clampQuantity(quantity);
      const newItem: CartItem = {
        id,
        product,
        quantity: safeQuantity,
        selectedOptions,
        notes: cleanNotes,
        unitPrice,
        totalPrice: unitPrice * safeQuantity,
      };
      return [...current, newItem];
    });
  }, []);

  const removeItem = useCallback((cartItemId: string) => {
    setItems((current) => current.filter((item) => item.id !== cartItemId));
  }, []);

  const updateQuantity = useCallback((cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((current) => current.filter((item) => item.id !== cartItemId));
      return;
    }

    const safeQuantity = clampQuantity(quantity);
    setItems((current) =>
      current.map((item) =>
        item.id === cartItemId
          ? { ...item, quantity: safeQuantity, totalPrice: safeQuantity * item.unitPrice }
          : item
      )
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const deliveryFee = items.length > 0 ? DELIVERY_FEE : 0;

    return {
      items,
      totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [items, addItem, updateQuantity, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart deve ser usado dentro de um <CartProvider>.');
  }
  return context;
}