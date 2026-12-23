import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Address, AddressInput } from '@/types/address';

/**
 * Endereços salvos no AsyncStorage do aparelho, em uma chave por usuário (`user.id`).
 * Cada cliente enxerga apenas os próprios endereços e nada é enviado ao servidor.
 */
export const MAX_ADDRESSES = 10;

export const ADDRESS_LIMITS = {
  nickname: 20,
  street: 100,
  number: 10,
  neighborhood: 60,
  complement: 60,
} as const;

function storageKey(userId: string): string {
  return `@catalog/addresses/${userId}`;
}

/** Remove espaços extras e quebras de linha. */
function clean(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function parseAddress(raw: unknown): Address | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;

  if (
    typeof record.id !== 'string' ||
    typeof record.nickname !== 'string' ||
    typeof record.street !== 'string' ||
    typeof record.number !== 'string' ||
    typeof record.neighborhood !== 'string'
  ) {
    return null;
  }

  return {
    id: record.id,
    nickname: record.nickname,
    street: record.street,
    number: record.number,
    neighborhood: record.neighborhood,
    complement: typeof record.complement === 'string' ? record.complement : '',
    isDefault: record.isDefault === true,
    updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : 0,
  };
}

/** Garante exatamente um padrão (se houver endereços) e ordena: padrão primeiro, depois os mais recentes. */
function normalize(list: Address[]): Address[] {
  const firstDefault = list.find((address) => address.isDefault) ?? list[0];

  return list
    .map((address) => ({ ...address, isDefault: address.id === firstDefault?.id }))
    .sort((a, b) => (a.isDefault === b.isDefault ? b.updatedAt - a.updatedAt : a.isDefault ? -1 : 1));
}

async function readAll(userId: string): Promise<Address[]> {
  const stored = await AsyncStorage.getItem(storageKey(userId));
  if (!stored) return [];

  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return normalize(parsed.flatMap((item) => {
      const address = parseAddress(item);
      return address ? [address] : [];
    }));
  } catch {
    return [];
  }
}

async function writeAll(userId: string, list: Address[]): Promise<Address[]> {
  const normalized = normalize(list);
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(normalized));
  return normalized;
}

/** Fila simples: gravações em sequência evitam que duas alterações seguidas se sobrescrevam. */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

function createId(): string {
  return `addr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadAddresses(userId: string): Promise<Address[]> {
  return enqueue(() => readAll(userId));
}

export interface SaveAddressOptions {
  /** Informe para editar um endereço existente; sem ele, cria um novo. */
  id?: string;
  /** Torna este endereço o padrão (o primeiro endereço salvo sempre vira o padrão). */
  makeDefault: boolean;
}

/** Cria ou edita um endereço e devolve a lista atualizada. */
export function saveAddress(userId: string, input: AddressInput, options: SaveAddressOptions): Promise<Address[]> {
  return enqueue(async () => {
    const list = await readAll(userId);
    const now = Date.now();
    const values: AddressInput = {
      nickname: clean(input.nickname),
      street: clean(input.street),
      number: clean(input.number),
      neighborhood: clean(input.neighborhood),
      complement: clean(input.complement),
    };

    const existing = options.id ? list.find((address) => address.id === options.id) : undefined;

    if (existing) {
      const updated = list.map((address) => {
        if (address.id === existing.id) {
          return { ...address, ...values, isDefault: address.isDefault || options.makeDefault, updatedAt: now };
        }
        return options.makeDefault ? { ...address, isDefault: false } : address;
      });
      return writeAll(userId, updated);
    }

    if (list.length >= MAX_ADDRESSES) {
      throw new Error(`Você pode salvar até ${MAX_ADDRESSES} endereços. Exclua algum para adicionar outro.`);
    }

    const created: Address = {
      id: createId(),
      ...values,
      isDefault: list.length === 0 || options.makeDefault,
      updatedAt: now,
    };
    const others = created.isDefault ? list.map((address) => ({ ...address, isDefault: false })) : list;
    return writeAll(userId, [...others, created]);
  });
}

/** Remove um endereço. Se era o padrão, o mais recente restante assume o posto. */
export function deleteAddress(userId: string, addressId: string): Promise<Address[]> {
  return enqueue(async () => {
    const list = await readAll(userId);
    return writeAll(
      userId,
      list.filter((address) => address.id !== addressId)
    );
  });
}

export function setDefaultAddress(userId: string, addressId: string): Promise<Address[]> {
  return enqueue(async () => {
    const list = await readAll(userId);
    return writeAll(
      userId,
      list.map((address) => ({ ...address, isDefault: address.id === addressId }))
    );
  });
}