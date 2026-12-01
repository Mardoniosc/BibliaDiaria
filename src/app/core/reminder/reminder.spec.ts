import { describe, expect, it } from 'vitest';

import { localDateKey } from '../utils/date-local';
import { buildReminderIcs, isReminderDue, msUntilNext, parseTimeMinutes, REMINDER_BODY } from './reminder-logic';

describe('regras do lembrete diário', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 10, h, m);
  const base = { enabled: true, time: '07:30', readToday: false, lastReminder: null };

  it('interpreta horários', () => {
    expect(parseTimeMinutes('07:30')).toBe(450);
    expect(parseTimeMinutes('23:59')).toBe(1439);
    expect(parseTimeMinutes('24:00')).toBeNull();
    expect(parseTimeMinutes('7:30')).toBeNull();
  });

  it('lembra só depois do horário, se ativo, sem leitura hoje e uma vez por dia', () => {
    const today = '2026-12-10';
    expect(isReminderDue(base, at(7, 29), today)).toBe(false);
    expect(isReminderDue(base, at(7, 30), today)).toBe(true);
    expect(isReminderDue({ ...base, enabled: false }, at(9), today)).toBe(false);
    expect(isReminderDue({ ...base, readToday: true }, at(9), today)).toBe(false);
    expect(isReminderDue({ ...base, lastReminder: today }, at(9), today)).toBe(false);
    expect(isReminderDue({ ...base, lastReminder: '2026-12-09' }, at(9), today)).toBe(true);
    expect(isReminderDue({ ...base, time: 'xx' }, at(9), today)).toBe(false);
  });

  it('calcula o próximo horário (hoje ou amanhã)', () => {
    expect(msUntilNext('07:30', at(7, 0))).toBe(30 * 60_000);
    expect(msUntilNext('07:30', at(8, 0))).toBe(23.5 * 60 * 60_000);
    expect(msUntilNext('07:30', at(7, 30))).toBe(24 * 60 * 60_000);
  });

  it('gera um evento de calendário diário válido (RFC 5545)', () => {
    const ics = buildReminderIcs({ time: '06:45', appUrl: 'https://exemplo.org/diaria', now: at(8), uid: 'abc@teste' });
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('DTSTART:20261211T064500');
    expect(lines).toContain('DTEND:20261211T070000');
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('UID:abc@teste');
    expect(lines).toContain('TRIGGER:PT0M');
    expect(lines).toContain('URL:https://exemplo.org/diaria');
    // Vírgulas e pontos e vírgulas escapados.
    expect(ics).toContain('Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé.'.replace(/,/g, '\\,'));
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(buildReminderIcs({ time: '09:00', appUrl: 'x', now: at(8), uid: 'u' })).toContain('DTSTART:20261210T090000');
  });
});
