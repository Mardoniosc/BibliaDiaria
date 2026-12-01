import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isReminderDue, REMINDER_BODY } from '../src/app/core/reminder/reminder-logic.ts';
import { localDateKey } from '../src/app/core/utils/date-local.ts';

describe('lembrete no Service Worker (public/reminder-sw.js)', () => {
  // Carrega o script clássico do SW num "self" falso e compara com a regra do app.
  const code = readFileSync(join(process.cwd(), 'public', 'reminder-sw.js'), 'utf8');
  const fakeSelf: Record<string, unknown> & { addEventListener: () => void } = { addEventListener: () => undefined };
  new Function('self', 'indexedDB', code)(fakeSelf, undefined);
  const sw = fakeSelf['BD_REMINDER'] as {
    shouldRemind(s: unknown, now: Date, readToday: boolean, last: string | null): boolean;
    todayKey(d: Date): string;
  };

  it('usa a mesma data local do app', () => {
    for (const d of [new Date(2026, 0, 1, 0, 5), new Date(2026, 11, 31, 23, 59)]) expect(sw.todayKey(d)).toBe(localDateKey(d));
  });

  it('toma a mesma decisão que o app em todas as combinações', () => {
    const now = [new Date(2026, 11, 10, 6, 59), new Date(2026, 11, 10, 7, 0), new Date(2026, 11, 10, 22, 0)];
    for (const enabled of [true, false])
      for (const time of ['07:00', '23:00', 'inválido'])
        for (const readToday of [true, false])
          for (const last of [null, '2026-12-10', '2026-12-09'])
            for (const n of now) {
              const app = isReminderDue({ enabled, time, readToday, lastReminder: last }, n, localDateKey(n));
              const worker = sw.shouldRemind({ notificationEnabled: enabled, notificationTime: time }, n, readToday, last);
              expect(worker, `${enabled}/${time}/${readToday}/${last}/${n.toTimeString()}`).toBe(app);
            }
    expect(sw.shouldRemind(undefined, now[2], false, null)).toBe(false);
  });

  it('usa a mesma mensagem do app', () => {
    expect(code).toContain(REMINDER_BODY);
  });
});
