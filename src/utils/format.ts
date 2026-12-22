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

/** Mantém só os dígitos de um texto. */
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}

/** Máscara de telefone brasileiro enquanto o cliente digita: (21) 98765-4321. */
export function formatPhoneBR(text: string): string {
  const digits = digitsOnly(text).slice(0, 11);

  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Converte timestamps do Postgres/Realtime em milissegundos. Normaliza variações que o Hermes pode não
 * aceitar: espaço no lugar do "T", mais de 3 casas decimais nos segundos e fuso curto ("+00").
 */
export function parseTimestamp(value: string): number {
  const normalized = value
    .trim()
    .replace(' ', 'T')
    .replace(/(\.\d{3})\d+/, '$1')
    .replace(/([+-]\d{2})$/, '$1:00');
  return Date.parse(normalized);
}

/** Ex.: "21/12/2026 às 14:32" (horário do aparelho). Retorna "" se a data for inválida. */
export function formatDateTime(value: string): string {
  const time = parseTimestamp(value);
  if (Number.isNaN(time)) return '';

  const date = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}