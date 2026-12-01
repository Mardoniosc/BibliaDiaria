/**
 * Regras do lembrete diário (módulo puro, testável).
 *
 * A mesma decisão é replicada em `public/reminder-sw.js` (Service Worker,
 * que não usa o build do Angular); os testes conferem as duas versões.
 */

export const REMINDER_TITLE = 'Bíblia Diária';
export const REMINDER_BODY = 'Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé.';

/** "07:30" → 450 (minutos desde a meia-noite); null se inválido. */
export function parseTimeMinutes(time: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export interface ReminderState {
  readonly enabled: boolean;
  readonly time: string;
  /** Já houve alguma leitura hoje. */
  readonly readToday: boolean;
  /** Data (YYYY-MM-DD) do último lembrete exibido. */
  readonly lastReminder: string | null;
}

/** O lembrete deve aparecer agora? (passou do horário, não leu hoje e ainda não lembrou hoje) */
export function isReminderDue(state: ReminderState, now: Date, todayKey: string): boolean {
  const minutes = parseTimeMinutes(state.time);
  if (!state.enabled || minutes === null) return false;
  if (now.getHours() * 60 + now.getMinutes() < minutes) return false;
  return !state.readToday && state.lastReminder !== todayKey;
}

/** Milissegundos até o próximo horário do lembrete (hoje, se ainda não passou; senão amanhã). */
export function msUntilNext(time: string, now: Date): number {
  const minutes = parseTimeMinutes(time) ?? 0;
  const next = new Date(now);
  next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

function icsDateLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
}

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Evento de calendário (iCalendar, RFC 5545) que se repete todo dia no
 * horário escolhido, com alarme. Horário "flutuante" (local do aparelho).
 * É a alternativa mais confiável no iOS, onde PWAs não agendam notificações.
 */
export function buildReminderIcs(options: { time: string; appUrl: string; now: Date; uid: string }): string {
  const minutes = parseTimeMinutes(options.time) ?? 7 * 60;
  const start = new Date(options.now);
  start.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (start.getTime() <= options.now.getTime()) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + 15 * 60_000);
  const stamp = options.now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Biblia Diaria//Lembrete//PT-BR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${options.uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDateLocal(start)}`,
    `DTEND:${icsDateLocal(end)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${icsEscape('Leitura bíblica diária')}`,
    `DESCRIPTION:${icsEscape(`${REMINDER_BODY}\nAbra a Bíblia Diária: ${options.appUrl}`)}`,
    `URL:${options.appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(REMINDER_BODY)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}
