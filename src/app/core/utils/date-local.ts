/** Data local no formato YYYY-MM-DD (não usa UTC, para respeitar o "dia" do usuário). */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Saudação conforme o horário local. */
export function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Data por extenso em português, ex.: "segunda-feira, 1 de dezembro de 2026". */
export function longDatePtBr(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const DAY_MS = 86_400_000;

/** Número do dia (dias desde 1970-01-01) de uma data local YYYY-MM-DD. */
export function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Data local YYYY-MM-DD correspondente a um número de dia. */
export function dateKeyFromDayNumber(day: number): string {
  const date = new Date(day * DAY_MS);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Soma (ou subtrai) dias a uma data YYYY-MM-DD. */
export function addDays(dateKey: string, days: number): string {
  return dateKeyFromDayNumber(dayNumber(dateKey) + days);
}

/** Data por extenso curta, ex.: "1 de dezembro de 2026", a partir de YYYY-MM-DD. */
export function dateKeyToLongPtBr(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d));
}

/** Hora local "HH:MM". */
export function timePtBr(timestamp: number): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(timestamp));
}
