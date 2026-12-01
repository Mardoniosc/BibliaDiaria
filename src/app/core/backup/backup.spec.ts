import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, disposeTestDb } from '../../../testing/test-providers';
import type { AppDb } from '../db/app-db';
import { META_KEYS } from '../models/meta.model';
import { DEFAULT_SETTINGS } from '../models/user-settings.model';
import { BACKUP_FORMAT, parseBackupText, validateBackup } from './backup-format';
import { createBackup, restoreBackup } from './backup-store';

const T0 = Date.UTC(2026, 11, 1, 12);

async function seed(db: AppDb): Promise<void> {
  await db.favorites.bulkAdd([
    { id: 'f1', bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, text: 'Porque Deus amou…', createdAt: T0 },
    { id: 'f2', bookId: 'sl', chapter: 22, verseStart: 1, verseEnd: 4, text: 'O Senhor me apascenta…', createdAt: T0 + 1 },
  ]);
  await db.annotations.add({ id: 'a1', bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 17, content: 'Nota', createdAt: T0, updatedAt: T0 });
  await db.reading_history.add({ id: 'h1', date: '2026-12-01', timestamp: T0, bookId: 'jo', chapter: 3, readingType: 'manual' });
  await db.daily_readings.add({ date: '2026-12-01', ref: { bookId: 'rm', chapter: 5, verseStart: 1, verseEnd: 5 }, planVersion: 1 });
  await db.settings.put({ ...DEFAULT_SETTINGS, theme: 'sepia', fontSize: 24 });
  await db.meta.put({ key: META_KEYS.lastPosition, value: { bookId: 'jo', chapter: 3, verse: 16, updatedAt: T0 } });
  // Dados da Bíblia NÃO entram no backup.
  await db.verses.add({ vid: 43003016, bookId: 'jo', chapter: 3, verse: 16, text: 'x' });
}

describe('validação do backup', () => {
  it('rejeita arquivos que não são backup, de versão futura ou estrutura inválida', () => {
    expect(parseBackupText('não é json')).toEqual({ ok: false, error: 'O arquivo não é um JSON válido.' });
    expect(validateBackup([])).toMatchObject({ ok: false });
    expect(validateBackup({ format: 'outro', version: 1, data: {} })).toMatchObject({ ok: false, error: 'O arquivo não é um backup da Bíblia Diária.' });
    expect(validateBackup({ format: BACKUP_FORMAT, version: 99, data: {} })).toMatchObject({ ok: false, error: expect.stringContaining('versão mais nova') });
    expect(validateBackup({ format: BACKUP_FORMAT, version: 1 })).toMatchObject({ ok: false, error: 'O backup não contém dados.' });
    expect(validateBackup({ format: BACKUP_FORMAT, version: 1, data: { favorites: 'x' } })).toMatchObject({ ok: false });
    expect(validateBackup({ format: BACKUP_FORMAT, version: 1, data: { favorites: new Array(100_001).fill(0) } })).toMatchObject({ ok: false });
  });

  it('ignora registros inválidos ou adulterados e descarta campos desconhecidos', () => {
    const good = { id: 'f1', bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, text: 'ok', createdAt: T0 };
    const result = validateBackup(
      JSON.parse(
        JSON.stringify({
          format: BACKUP_FORMAT,
          version: 1,
          data: {
            favorites: [
              { ...good, extra: '<script>', __proto__: { admin: true } },
              { ...good, id: 'f2', bookId: 'xx' }, // livro inexistente
              { ...good, id: 'f3', chapter: 22 }, // João tem 21 capítulos
              { ...good, id: 'f4', verseStart: 5, verseEnd: 2 }, // intervalo invertido
              { ...good, id: 'f5', createdAt: 1e20 }, // data absurda
              { ...good, id: '../../x' }, // id inválido
              { ...good, id: 'f6', text: 'x'.repeat(20_001) }, // grande demais
            ],
            annotations: [
              { id: 'a1', bookId: 'jo', chapter: 3, verseStart: 1, verseEnd: 1, content: '   ', createdAt: T0, updatedAt: T0 },
            ],
            readingHistory: [
              { id: 'h1', date: '2026-02-30', timestamp: T0, bookId: 'jo', chapter: 1, readingType: 'manual' }, // data inexistente
              { id: 'h2', date: '2026-02-28', timestamp: T0, bookId: 'jo', chapter: 1, readingType: 'hack' },
              { id: 'h3', date: '2026-02-28', timestamp: T0, bookId: 'jo', chapter: 1, readingType: 'daily' },
            ],
            settings: { theme: 'neon', fontSize: 999, id: 'outro' },
            readingPosition: { bookId: 'jo', chapter: 99, verse: 1, updatedAt: T0 },
          },
        }),
      ),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.data.favorites).toEqual([good]);
    expect(Object.keys(result.backup.data.favorites[0]).sort()).toEqual(['bookId', 'chapter', 'createdAt', 'id', 'text', 'verseEnd', 'verseStart']);
    expect(({} as Record<string, unknown>)['admin']).toBeUndefined();
    expect(result.backup.data.annotations).toEqual([]);
    expect(result.backup.data.readingHistory.map((h) => h.id)).toEqual(['h3']);
    expect(result.backup.data.settings).toMatchObject({ id: 'user', theme: 'light', fontSize: 30 });
    expect(result.backup.data.readingPosition).toBeNull();
    expect(result.ignored).toBe(6 + 1 + 2 + 1);
    expect(result.summary).toMatchObject({ favorites: 1, readingHistory: 1, settings: true, readingPosition: false });
  });
});

describe('exportar e restaurar', () => {
  let source: AppDb;
  let target: AppDb;
  beforeEach(async () => {
    source = createTestDb();
    target = createTestDb();
    await seed(source);
  });
  afterEach(async () => {
    await disposeTestDb(source);
    await disposeTestDb(target);
  });

  it('ida e volta: o backup restaurado num aparelho vazio é idêntico, sem a Bíblia', async () => {
    const backup = await createBackup(source, new Date(T0));
    const text = JSON.stringify(backup);
    expect(text).not.toContain('"vid"');
    const parsed = parseBackupText(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.ignored).toBe(0);
    expect(parsed.summary).toEqual({ favorites: 2, annotations: 1, readingHistory: 1, dailyReadings: 1, settings: true, readingPosition: true });

    await restoreBackup(target, parsed.backup, 'replace');
    expect(await target.favorites.orderBy('id').toArray()).toEqual(await source.favorites.orderBy('id').toArray());
    expect(await target.annotations.toArray()).toEqual(await source.annotations.toArray());
    expect(await target.reading_history.toArray()).toEqual(await source.reading_history.toArray());
    expect(await target.daily_readings.toArray()).toEqual(await source.daily_readings.toArray());
    expect(await target.settings.get('user')).toMatchObject({ theme: 'sepia', fontSize: 24 });
    expect((await target.meta.get(META_KEYS.lastPosition))?.value).toMatchObject({ bookId: 'jo', verse: 16 });
    expect(await target.verses.count()).toBe(0);
  });

  it('mesclar: não apaga nada, não duplica trechos e mantém a anotação mais recente', async () => {
    await target.favorites.add({ id: 'local', bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, text: 'local', createdAt: T0 + 5 });
    await target.annotations.add({ id: 'a1', bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 17, content: 'Editada depois', createdAt: T0, updatedAt: T0 + 999 });
    await target.settings.put({ ...DEFAULT_SETTINGS, theme: 'dark' });
    await target.reading_history.add({ id: 'h-local', date: '2026-11-30', timestamp: T0 - 1, bookId: 'rt', chapter: 1, readingType: 'daily' });

    const backup = await createBackup(source, new Date(T0));
    const result = await restoreBackup(target, backup, 'merge');
    expect(result.written).toMatchObject({ favorites: 1, annotations: 0, readingHistory: 1, dailyReadings: 1, settings: false });
    expect((await target.favorites.toArray()).map((f) => f.id).sort()).toEqual(['f2', 'local']);
    expect((await target.annotations.get('a1'))?.content).toBe('Editada depois');
    expect(await target.reading_history.count()).toBe(2);
    expect((await target.settings.get('user'))?.theme).toBe('dark');

    // Mesclar de novo não muda nada.
    const again = await restoreBackup(target, backup, 'merge');
    expect(again.written).toMatchObject({ favorites: 0, annotations: 0, readingHistory: 0, dailyReadings: 0 });
  });

  it('substituir: apaga os dados pessoais locais e usa só os do backup', async () => {
    await target.favorites.add({ id: 'local', bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 1, text: 'local', createdAt: T0 });
    const backup = await createBackup(source, new Date(T0));
    await restoreBackup(target, backup, 'replace');
    expect((await target.favorites.toArray()).map((f) => f.id).sort()).toEqual(['f1', 'f2']);
  });
});
