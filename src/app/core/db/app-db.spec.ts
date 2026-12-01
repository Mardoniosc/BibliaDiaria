import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, disposeTestDb } from '../../../testing/test-providers';
import { makeVid } from '../models/bible-verse.model';
import { DEFAULT_SETTINGS } from '../models/user-settings.model';
import type { AppDb } from './app-db';
import { BIBLE_TABLES, PERSONAL_TABLES } from './app-db';
import { CURRENT_SCHEMA_VERSION, SCHEMA_VERSIONS } from './migrations';

describe('AppDb (IndexedDB/Dexie)', () => {
  let db: AppDb;

  beforeEach(async () => {
    db = createTestDb();
    await db.open();
  });

  afterEach(async () => {
    await disposeTestDb(db);
  });

  it('abre na versão atual do esquema com todas as tabelas previstas', () => {
    expect(db.verno).toBe(CURRENT_SCHEMA_VERSION);
    const names = db.tables.map((t) => t.name).sort();
    expect(names).toEqual(
      [
        'annotations',
        'books',
        'chapters',
        'daily_readings',
        'favorites',
        'meta',
        'reading_history',
        'search_index',
        'settings',
        'verses',
      ].sort(),
    );
    for (const t of [...PERSONAL_TABLES, ...BIBLE_TABLES]) {
      expect(names).toContain(t);
    }
  });

  it('versões de esquema são estritamente crescentes', () => {
    const versions = SCHEMA_VERSIONS.map((v) => v.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
  });

  it('consulta versículos por capítulo via índice composto', async () => {
    await db.verses.bulkPut([
      { vid: makeVid(1, 1, 1), bookId: 'gn', chapter: 1, verse: 1, text: 'a' },
      { vid: makeVid(1, 1, 2), bookId: 'gn', chapter: 1, verse: 2, text: 'b' },
      { vid: makeVid(1, 2, 1), bookId: 'gn', chapter: 2, verse: 1, text: 'c' },
    ]);
    const ch1 = await db.verses.where('[bookId+chapter]').equals(['gn', 1]).sortBy('vid');
    expect(ch1.map((v) => v.verse)).toEqual([1, 2]);
  });

  it('armazena capítulos com chave composta e numeração com lacunas', async () => {
    await db.chapters.put({ bookId: 'gn', chapter: 15, verseNumbers: [1, 2, 3, 5, 6] });
    const c = await db.chapters.get(['gn', 15]);
    expect(c?.verseNumbers).toEqual([1, 2, 3, 5, 6]);
  });

  it('persiste favoritos, histórico, anotações, configurações e meta', async () => {
    await db.favorites.put({
      id: 'f1',
      bookId: 'jo',
      chapter: 3,
      verseStart: 16,
      verseEnd: 16,
      text: 't',
      createdAt: 1,
    });
    await db.reading_history.bulkPut([
      { id: 'h1', date: '2026-12-01', timestamp: 10, bookId: 'jo', chapter: 3, readingType: 'manual' },
      { id: 'h2', date: '2026-12-01', timestamp: 20, bookId: 'sl', chapter: 22, readingType: 'daily' },
      { id: 'h3', date: '2026-11-30', timestamp: 5, bookId: 'gn', chapter: 1, readingType: 'random' },
    ]);
    await db.annotations.put({
      id: 'a1',
      bookId: 'jo',
      chapter: 3,
      verseStart: 16,
      verseEnd: 17,
      content: 'nota',
      createdAt: 1,
      updatedAt: 2,
    });
    await db.settings.put(DEFAULT_SETTINGS);
    await db.meta.put({ key: 'bibleReady', value: false });

    expect(await db.favorites.where('[bookId+chapter+verseStart]').equals(['jo', 3, 16]).count()).toBe(1);
    expect(await db.reading_history.where('date').equals('2026-12-01').count()).toBe(2);
    const distinctDays = await db.reading_history.orderBy('date').uniqueKeys();
    expect(distinctDays).toEqual(['2026-11-30', '2026-12-01']);
    expect((await db.annotations.get('a1'))?.content).toBe('nota');
    expect((await db.settings.get('user'))?.theme).toBe('light');
    expect((await db.meta.get('bibleReady'))?.value).toBe(false);
  });

  it('mantém os dados após fechar e reabrir o banco', async () => {
    await db.favorites.put({ id: 'f2', bookId: 'sl', chapter: 22, verseStart: 1, verseEnd: 6, text: 'x', createdAt: 3 });
    db.close();
    await db.open();
    expect(await db.favorites.count()).toBe(1);
  });
});
