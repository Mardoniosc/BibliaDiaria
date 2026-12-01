import { describe, expect, it } from 'vitest';

import { formatBytes } from '../services/storage.service';
import { greetingFor, localDateKey, longDatePtBr } from './date-local';
import { newId } from './id';

describe('date-local', () => {
  it('usa a data local (não UTC)', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateKey(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('saúda conforme o horário', () => {
    expect(greetingFor(new Date(2026, 0, 1, 6))).toBe('Bom dia');
    expect(greetingFor(new Date(2026, 0, 1, 13))).toBe('Boa tarde');
    expect(greetingFor(new Date(2026, 0, 1, 22))).toBe('Boa noite');
    expect(greetingFor(new Date(2026, 0, 1, 3))).toBe('Boa noite');
  });

  it('formata a data por extenso em português', () => {
    expect(longDatePtBr(new Date(2026, 11, 1))).toContain('dezembro');
  });
});

describe('newId', () => {
  it('gera UUIDs v4 distintos', () => {
    const ids = new Set(Array.from({ length: 200 }, () => newId()));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('formatBytes', () => {
  it('formata tamanhos', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5,0 MB');
    expect(formatBytes(-1)).toBe('—');
  });
});
