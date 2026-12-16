import type { PrepTime } from '@/types/catalog';

/** Formata um número como moeda brasileira, sem depender de Intl (evita divergências entre plataformas). */
export function formatCurrency(value: number): string {
  const [integerPart, decimalPart] = value.toFixed(2).split('.');
  const withThousands = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${withThousands},${decimalPart}`;
}

/** Ex.: { minMinutes: 20, maxMinutes: 30 } -> "20-30 min". */
export function formatPrepTime({ minMinutes, maxMinutes }: PrepTime): string {
  return minMinutes === maxMinutes ? `${minMinutes} min` : `${minMinutes}-${maxMinutes} min`;
}

/** Remove acentos e converte para minúsculas, para buscas tolerantes ("pao" encontra "Pão"). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
