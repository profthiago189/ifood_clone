/** Endereço salvo pelo cliente (guardado no aparelho, vinculado ao id do usuário). */
export interface Address {
  id: string;
  /** Apelido: "Casa", "Trabalho" ou um nome livre. */
  nickname: string;
  street: string;
  number: string;
  neighborhood: string;
  /** Opcional (apto, bloco, ponto de referência). */
  complement: string;
  /** Exatamente um endereço da lista é o padrão. */
  isDefault: boolean;
  /** Milissegundos desde 1970 da última alteração. */
  updatedAt: number;
}

/** Campos digitados no formulário. */
export type AddressInput = Pick<Address, 'nickname' | 'street' | 'number' | 'neighborhood' | 'complement'>;