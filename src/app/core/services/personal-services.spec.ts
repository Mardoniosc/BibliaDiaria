import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildDataset, createFakeFetch, type FixtureBook, TEST_BASE_URL } from '../../../testing/bible-fixtures';
import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import { installBible } from '../bible/bible-importer';
import type { AppDb } from '../db/app-db';
import { META_KEYS } from '../models/meta.model';
import { buildSearchIndex, getSearchIndexInfo } from '../search/search-index-builder';
import { CLOCK } from '../utils/clock';
import { AnnotationError, AnnotationsService } from './annotations.service';
import { BIBLE_FETCH, BIBLE_USE_WORKER, BibleInstallService } from './bible-install.service';
import { FavoritesService } from './favorites.service';
import { SEARCH_USE_WORKER, SearchService } from './search.service';

let now = new Date(2026, 11, 1, 10, 0).getTime();

/** Salmos com 23 capítulos sintéticos (para testar a numeração 23 → 22). */
const psalms: FixtureBook = {
  id: 'sl',
  chapters: Array.from({ length: 23 }, (_, i) => ({
    v: [[1, i === 21 ? 'O Senhor me apascenta: nada me falta.' : `Salmo de teste número ${i + 1}.`]] as [number, string][],
  })),
};

const FIXTURE: readonly FixtureBook[] = [
  {
    id: 'rt',
    chapters: [
      { v: [[1, 'O amor de Deus é grande.'], [2, 'A fé e a esperança permanecem.'], [3, 'Os amorosos e as amoras.']] },
      { v: [[1, 'Deus é amor e luz.']] },
    ],
  },
  { id: 'ab', chapters: [{ v: [[1, 'Esperança dos justos.'], [2, 'A luz veio ao mundo.']] }] },
  { id: 'fm', chapters: [{ v: [[1, 'Vós sois a luz do mundo, diz o amor.']] }] },
  psalms,
];

async function setup(): Promise<AppDb> {
  const db = createTestDb();
  const fake = createFakeFetch(await buildDataset(FIXTURE));
  TestBed.configureTestingModule({
    providers: [
      ...testProviders(db),
      { provide: CLOCK, useValue: () => now },
      { provide: BIBLE_FETCH, useValue: fake.fn },
      { provide: BIBLE_USE_WORKER, useValue: false },
      { provide: SEARCH_USE_WORKER, useValue: false },
    ],
  });
  await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
  return db;
}

describe('FavoritesService', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup()));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('favorita versículo, intervalo e capítulo inteiro, guardando o texto', async () => {
    const service = TestBed.inject(FavoritesService);
    const one = await service.add({ bookId: 'rt', chapter: 1, verseStart: 2, verseEnd: 2 });
    expect(one).toMatchObject({ bookId: 'rt', chapter: 1, verseStart: 2, verseEnd: 2, text: 'A fé e a esperança permanecem.', createdAt: now });
    const range = await service.add({ bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 2 });
    expect(range.text).toBe('O amor de Deus é grande. A fé e a esperança permanecem.');
    const chapter = await service.add({ bookId: 'ab', chapter: 1 });
    expect(chapter).toMatchObject({ verseStart: 1, verseEnd: 2 });
    // Repetir não duplica.
    expect((await service.add({ bookId: 'rt', chapter: 1, verseStart: 2, verseEnd: 2 })).id).toBe(one.id);
    expect(await db.favorites.count()).toBe(3);
    expect((await service.forChapter('rt', 1)).length).toBe(2);
  });

  it('alterna, desfaz a remoção, lista os mais recentes primeiro e pesquisa sem acentos', async () => {
    const service = TestBed.inject(FavoritesService);
    expect(await service.toggle({ bookId: 'rt', chapter: 2, verseStart: 1, verseEnd: 1 })).toBe(true);
    now += 1000;
    await service.add({ bookId: 'fm', chapter: 1, verseStart: 1, verseEnd: 1 });
    expect((await service.list()).map((f) => f.bookId)).toEqual(['fm', 'rt']);
    expect((await service.search('LUZ')).map((f) => f.bookId)).toEqual(['fm', 'rt']);
    expect((await service.search('filêmon')).map((f) => f.bookId)).toEqual(['fm']);
    expect(await service.search('esperanca')).toEqual([]);

    const [latest] = await service.list();
    await service.remove(latest.id);
    expect(await service.isFavorite({ bookId: 'fm', chapter: 1, verseStart: 1, verseEnd: 1 })).toBe(false);
    await service.restore(latest);
    expect((await service.list())[0]).toEqual(latest);

    expect(await service.toggle({ bookId: 'rt', chapter: 2, verseStart: 1, verseEnd: 1 })).toBe(false);
    expect(service.changes()).toBeGreaterThanOrEqual(5);
  });
});

describe('AnnotationsService', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup()));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('cria, edita (atualizando a data), pesquisa e exclui', async () => {
    const service = TestBed.inject(AnnotationsService);
    const range = { bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 2 };
    const created = await service.create(range, '  Deus nos ama.\r\nSempre.  ');
    expect(created).toMatchObject({ ...range, content: 'Deus nos ama.\nSempre.', createdAt: now, updatedAt: now });
    now += 60_000;
    const updated = await service.update(created.id, 'Deus nos ama muito.');
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBe(now);
    expect((await service.search('muito')).length).toBe(1);
    expect((await service.search('rute 1')).length).toBe(1);
    expect((await service.forChapter('rt', 1)).map((a) => a.id)).toEqual([created.id]);
    await service.remove(created.id);
    expect(await service.list()).toEqual([]);
  });

  it('rejeita anotação vazia ou longa demais', async () => {
    const service = TestBed.inject(AnnotationsService);
    const range = { bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 1 };
    await expect(service.create(range, '   ')).rejects.toBeInstanceOf(AnnotationError);
    await expect(service.create(range, 'x'.repeat(5001))).rejects.toThrow('até 5000 caracteres');
    await expect(service.update('inexistente', 'texto')).rejects.toThrow('não encontrada');
  });
});

describe('Busca offline', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup()));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  async function readySearch(): Promise<SearchService> {
    const install = TestBed.inject(BibleInstallService);
    Object.defineProperty(install, 'baseUrl', { get: () => TEST_BASE_URL });
    await install.init();
    const search = TestBed.inject(SearchService);
    await search.ensureIndex();
    expect(search.ready()).toBe(true);
    return search;
  }

  it('constrói o índice compacto e reconhece quando está desatualizado', async () => {
    const info = await buildSearchIndex(db);
    expect(info.terms).toBeGreaterThan(10);
    const rec = await db.search_index.get('luz');
    expect(Object.prototype.toString.call(rec?.vids)).toBe('[object Uint32Array]');
    expect(Array.from(rec!.vids)).toEqual([...rec!.vids].sort((a, b) => a - b));
    expect(await db.search_index.get('de')).toBeUndefined(); // palavra comum
    expect(await getSearchIndexInfo(db)).toEqual(info);
    // Nova versão da Bíblia: o índice antigo deixa de valer.
    const ready = await db.meta.get(META_KEYS.bibleReady);
    await db.meta.put({ key: META_KEYS.bibleReady, value: { ...(ready!.value as object), dataVersion: 'outra' } });
    expect(await getSearchIndexInfo(db)).toBeNull();
  });

  it('busca palavras (todas), prefixo, expressão exata e filtra por testamento', async () => {
    const search = await readySearch();
    const refs = async (q: string, t?: 'AT' | 'NT') => (await search.searchText(q, { testament: t })).hits.map((h) => h.label);

    expect(await refs('amor ')).toEqual(['Rute 1:1', 'Rute 2:1', 'Filêmon 1:1']);
    expect(await refs('amor')).toEqual(['Rute 1:1', 'Rute 1:3', 'Rute 2:1', 'Filêmon 1:1']); // prefixo: amorosos
    expect(await refs('fé')).toEqual(['Rute 1:2']);
    expect(await refs('ESPERANCA')).toEqual(['Rute 1:2', 'Abdias 1:1']);
    expect(await refs('luz mundo')).toEqual(['Abdias 1:2', 'Filêmon 1:1']);
    expect(await refs('"luz do mundo"')).toEqual(['Filêmon 1:1']);
    expect(await refs('luz', 'NT')).toEqual(['Filêmon 1:1']);
    expect(await refs('xyzabc')).toEqual([]);

    const common = await search.searchText('de que');
    expect(common.tooCommon).toBe(true);

    const page1 = await search.searchText('luz', { limit: 1 });
    const page2 = await search.searchText('luz', { limit: 1, offset: 1 });
    expect(page1.total).toBe(3);
    expect([page1.hits[0].label, page2.hits[0].label]).toEqual(['Rute 2:1', 'Abdias 1:2']);
    expect(page1.hits[0].segments.filter((s) => s.hit).map((s) => s.text)).toEqual(['luz']);
  });

  it('busca por referência, com a correspondência dos Salmos 23 → 22', async () => {
    const search = await readySearch();
    const [rute] = await search.searchReferences('Rute 1:2');
    expect(rute).toMatchObject({ label: 'Rute 1:2', link: ['/biblia', 'rt', 1], queryParams: { v: '2' }, preview: 'A fé e a esperança permanecem.' });

    const psalm = await search.searchReferences('Salmos 23');
    expect(psalm.map((r) => r.label)).toEqual(['Salmos 23', 'Salmos 22']);
    expect(psalm[0].note).toBe('Numeração desta tradução (Vulgata)');
    expect(psalm[1].note).toContain('Salmo 23 na numeração hebraica');
    expect(psalm[1].preview).toBe('O Senhor me apascenta: nada me falta.');

    const missing = await search.searchReferences('Rute 1:9');
    expect(missing[0].note).toContain('não existe nesta tradução');
    expect(await search.searchReferences('Rute 9')).toEqual([]);
    expect((await search.searchReferences('Rute'))[0]).toMatchObject({ label: 'Rute', link: ['/biblia', 'rt'] });
    expect(await search.searchReferences('amor')).toEqual([]);
  });
});
