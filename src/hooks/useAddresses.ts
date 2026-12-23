import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
    deleteAddress,
    loadAddresses,
    saveAddress,
    setDefaultAddress,
    type SaveAddressOptions,
} from '@/services/addressService';
import type { Address, AddressInput } from '@/types/address';

export interface UseAddressesResult {
  addresses: Address[];
  /** Endereço padrão (ou null se o cliente ainda não salvou nenhum). */
  defaultAddress: Address | null;
  /** Verdadeiro enquanto os endereços do aparelho estão sendo lidos. */
  loading: boolean;
  /** Cria ou edita; lança `Error` com mensagem amigável (ex.: limite de endereços). */
  save: (input: AddressInput, options: SaveAddressOptions) => Promise<void>;
  remove: (addressId: string) => Promise<void>;
  makeDefault: (addressId: string) => Promise<void>;
}

/**
 * Endereços salvos do cliente logado. Recarrega sempre que a tela volta ao foco, então alterações feitas
 * em "Meus endereços" aparecem no carrinho ao voltar.
 */
export function useAddresses(userId: string | undefined): UseAddressesResult {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!userId) {
      setAddresses([]);
      setLoading(false);
      return;
    }

    try {
      const list = await loadAddresses(userId);
      if (mountedRef.current) setAddresses(list);
    } catch (error) {
      console.warn('[useAddresses] Falha ao ler os endereços salvos:', error);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const apply = useCallback((list: Address[]) => {
    if (mountedRef.current) setAddresses(list);
  }, []);

  const save = useCallback<UseAddressesResult['save']>(
    async (input, options) => {
      if (!userId) throw new Error('Entre na sua conta para salvar endereços.');
      apply(await saveAddress(userId, input, options));
    },
    [userId, apply]
  );

  const remove = useCallback(
    async (addressId: string) => {
      if (!userId) return;
      apply(await deleteAddress(userId, addressId));
    },
    [userId, apply]
  );

  const makeDefault = useCallback(
    async (addressId: string) => {
      if (!userId) return;
      apply(await setDefaultAddress(userId, addressId));
    },
    [userId, apply]
  );

  return {
    addresses,
    defaultAddress: addresses.find((address) => address.isDefault) ?? null,
    loading,
    save,
    remove,
    makeDefault,
  };
}