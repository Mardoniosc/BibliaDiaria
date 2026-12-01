import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildDataset, createFakeFetch, type FakeFetch, TEST_BASE_URL } from '../../../testing/bible-fixtures';
import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import { installBible } from '../bible/bible-importer';
import type { AppDb } from '../db/app-db';
import { META_KEYS } from '../models/meta.model';
import { BibleDataService } from './bible-data.service';
import { BIBLE_FETCH, BIBLE_USE_WORKER, BibleInstallService } from './bible-install.service';
import { BibleReaderService } from './bible-reader.service';

describe('BibleInstallService', () => {
  let db: AppDb;
  let fake: FakeFetch;

  beforeEach(async () => {
    db = createTestDb();
    fake = createFakeFetch(await buildDataset());
    TestBed.configureTestingModule({
      providers: [
        ...testProviders(db),
        { provide: BIBLE_FETCH, useValue: fake.fn },
        { provide: BIBLE_USE_WORKER, useValue: false },
      ],
    });
    // document.baseURI no jsdom é http://localhost:3000/; os dados de teste ficam em TEST_BASE_URL.
    Object.defineProperty(TestBed.inject(BibleInstallService), 'baseUrl', { get: () => TEST_BASE_URL });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('instala na primeira execução e fica pronto', async () => {
    const service = TestBed.inject(BibleInstallService);
    expect(service.ready()).toBe(false);
    await service.init();
    expect(service.status()).toBe('ready');
    expect(service.ready()).toBe(true);
    expect(service.percent()).toBe(100);
    expect(service.info()?.books).toBe(3);
  });

  it('mostra erro amigável sem internet e permite tentar de novo', async () => {
    fake.failOn('/books/');
    const service = TestBed.inject(BibleInstallService);
    await service.init();
    expect(service.status()).toBe('error');
    expect(service.ready()).toBe(false);
    expect(service.error()?.code).toBe('network');
    expect(service.error()?.message).toContain('Conecte-se');

    fake.failOn(null);
    await service.install();
    expect(service.status()).toBe('ready');
    expect(service.error()).toBeNull();
  });

  it('com a Bíblia já instalada, fica pronto mesmo offline', async () => {
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    fake.failOn('teste.local');
    const service = TestBed.inject(BibleInstallService);
    await service.init();
    expect(service.status()).toBe('ready');
  });

  it('chamadas concorrentes compartilham a mesma instalação', async () => {
    const service = TestBed.inject(BibleInstallService);
    await Promise.all([service.install(), service.install()]);
    expect(fake.calls.filter((u) => u.endsWith('manifest.json'))).toHaveLength(1);
  });
});

describe('BibleDataService', () => {
  let db: AppDb;

  beforeEach(async () => {
    db = createTestDb();
    const fake = createFakeFetch(await buildDataset());
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    TestBed.configureTestingModule({ providers: testProviders(db) });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('lê um capítulo em ordem, com lacunas e nota preservadas', async () => {
    const data = TestBed.inject(BibleDataService);
    const ch = await data.getChapter('rt', 2);
    expect(ch?.book.name).toBe('Rute');
    expect(ch?.verses.map((v) => v.verse)).toEqual([1, 3]);
    expect(ch?.note).toBe('Nota de teste.');
    expect(await data.getVerseNumbers('rt', 2)).toEqual([1, 3]);
  });

  it('retorna null para capítulo inexistente ou não instalado', async () => {
    const data = TestBed.inject(BibleDataService);
    expect(await data.getChapter('rt', 9)).toBeNull();
    expect(await data.getChapter('xx', 1)).toBeNull();
    expect(await data.getChapter('gn', 1)).toBeNull(); // existe no catálogo, não nos dados de teste
  });

  it('filtra passagens por intervalo de versículos reais', async () => {
    const data = TestBed.inject(BibleDataService);
    expect((await data.getPassage({ bookId: 'ab', chapter: 1, verseStart: 2, verseEnd: 3 })).map((v) => v.verse)).toEqual([2, 3]);
    expect((await data.getPassage({ bookId: 'rt', chapter: 2, verseStart: 1, verseEnd: 3 })).map((v) => v.verse)).toEqual([1, 3]);
    expect(await data.getPassage({ bookId: 'ab', chapter: 1 })).toHaveLength(3);
  });

  it('navega entre capítulos atravessando livros', () => {
    const data = TestBed.inject(BibleDataService);
    expect(data.neighbors('gn', 1)).toEqual({ prev: null, next: { bookId: 'gn', chapter: 2 } });
    expect(data.neighbors('gn', 50).next).toEqual({ bookId: 'ex', chapter: 1 });
    expect(data.neighbors('ex', 1).prev).toEqual({ bookId: 'gn', chapter: 50 });
    expect(data.neighbors('est', 16).next).toEqual({ bookId: '1mc', chapter: 1 });
    expect(data.neighbors('ml', 4).next).toEqual({ bookId: 'mt', chapter: 1 });
    expect(data.neighbors('ap', 22).next).toBeNull();
  });
});

describe('BibleReaderService', () => {
  let db: AppDb;

  beforeEach(() => {
    db = createTestDb();
    TestBed.configureTestingModule({ providers: testProviders(db) });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('agrupa gravações e persiste a última posição', async () => {
    const reader = TestBed.inject(BibleReaderService);
    await reader.ready;
    reader.savePosition('jo', 3, 1, 10_000);
    reader.savePosition('jo', 3, 16, 10_000);
    expect(reader.lastPosition()).toMatchObject({ bookId: 'jo', chapter: 3, verse: 16 });
    expect(await db.meta.get(META_KEYS.lastPosition)).toBeUndefined();
    await reader.flush();
    expect((await db.meta.get(META_KEYS.lastPosition))?.value).toMatchObject({ bookId: 'jo', chapter: 3, verse: 16 });
  });

  it('carrega a posição salva ao iniciar e ignora livros inválidos', async () => {
    await db.meta.put({ key: META_KEYS.lastPosition, value: { bookId: 'sl', chapter: 22, verse: 4, updatedAt: 1 } });
    const reader = TestBed.inject(BibleReaderService);
    await reader.ready;
    expect(reader.lastPosition()?.chapter).toBe(22);
  });
});
