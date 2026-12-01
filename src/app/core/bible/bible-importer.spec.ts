import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildDataset, createFakeFetch, type Dataset, TEST_BASE_URL } from '../../../testing/bible-fixtures';
import { createTestDb, disposeTestDb } from '../../../testing/test-providers';
import type { AppDb } from '../db/app-db';
import { makeVid } from '../models/bible-verse.model';
import { META_KEYS } from '../models/meta.model';
import { BibleInstallError, getReadyInfo, type InstallProgress, installBible, validateManifest } from './bible-importer';

describe('installBible (importação para o IndexedDB)', () => {
  let db: AppDb;
  let dataset: Dataset;

  beforeEach(async () => {
    db = createTestDb();
    dataset = await buildDataset();
  });

  afterEach(async () => {
    await disposeTestDb(db);
  });

  it('importa, verifica e só então marca a Bíblia como pronta', async () => {
    const fake = createFakeFetch(dataset);
    const phases: InstallProgress['phase'][] = [];
    let last: InstallProgress | undefined;
    const info = await installBible(db, {
      baseUrl: TEST_BASE_URL,
      fetchFn: fake.fn,
      onProgress: (p) => {
        if (phases.at(-1) !== p.phase) phases.push(p.phase);
        last = p;
      },
    });

    expect(phases).toEqual(['manifest', 'download', 'verify', 'done']);
    expect(last?.bytesDone).toBe(dataset.manifest.totals.bytes);
    expect(info).toMatchObject({ dataVersion: dataset.manifest.dataVersion, books: 3, chapters: 4, verses: 8 });
    expect(await getReadyInfo(db)).toMatchObject({ dataVersion: dataset.manifest.dataVersion });

    expect(await db.books.count()).toBe(3);
    const rt2 = await db.chapters.get(['rt', 2]);
    expect(rt2?.verseNumbers).toEqual([1, 3]);
    expect(rt2?.note).toBe('Nota de teste.');
    const v = await db.verses.get(makeVid(8, 2, 3));
    expect(v).toMatchObject({ bookId: 'rt', chapter: 2, verse: 3 });
    expect((await db.books.get('ab'))?.verseCount).toBe(3);
  });

  it('é idempotente: não baixa de novo a mesma versão', async () => {
    const fake = createFakeFetch(dataset);
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    const before = fake.calls.length;
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    expect(fake.calls.slice(before)).toEqual([TEST_BASE_URL + 'manifest.json']);
  });

  it('retoma uma instalação interrompida sem baixar de novo o que já foi gravado', async () => {
    const fake = createFakeFetch(dataset);
    fake.failOn('/books/ab.');
    await expect(installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn })).rejects.toMatchObject({ code: 'network' });
    expect(await getReadyInfo(db)).toBeNull();
    const state = (await db.meta.get(META_KEYS.bibleImportState))?.value as { importedBooks: string[] };
    expect(state.importedBooks).toEqual(['rt']);

    fake.failOn(null);
    const callsBefore = fake.calls.length;
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    const bookCalls = fake.calls.slice(callsBefore).filter((u) => u.includes('/books/'));
    expect(bookCalls.map((u) => u.split('/').pop()!.split('.')[0])).toEqual(['ab', 'fm']);
    expect(await getReadyInfo(db)).not.toBeNull();
  });

  it('rejeita arquivo corrompido (SHA-256 diferente) sem marcar como pronto', async () => {
    const fake = createFakeFetch(dataset);
    const target = dataset.manifest.books[1].file;
    fake.override(target, dataset.files.get(target)!.replace('Abdias', 'Abdiaz'));
    const error = await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn }).catch((e) => e);
    expect(error).toBeInstanceOf(BibleInstallError);
    expect(error.code).toBe('integrity');
    expect(await getReadyInfo(db)).toBeNull();
  });

  it('atualiza para uma nova versão dos dados preservando dados pessoais', async () => {
    const fake = createFakeFetch(dataset);
    await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    await db.favorites.put({ id: 'f1', bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 1, text: 'x', createdAt: 1 });

    const v2 = await buildDataset(undefined, ' (v2)');
    fake.setDataset(v2);
    const info = await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
    expect(info.dataVersion).toBe(v2.manifest.dataVersion);
    expect((await db.verses.get(makeVid(8, 1, 1)))?.text).toBe('Rute um um. (v2)');
    expect(await db.favorites.count()).toBe(1);
  });

  it('falha com erro de rede quando offline antes de concluir', async () => {
    const fake = createFakeFetch(dataset);
    fake.failOn('manifest.json');
    await expect(installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn })).rejects.toMatchObject({ code: 'network' });
  });
});

describe('validateManifest', () => {
  it('aceita um manifesto consistente', async () => {
    const { manifest } = await buildDataset();
    expect(validateManifest(JSON.parse(JSON.stringify(manifest))).books).toHaveLength(3);
  });

  it.each([
    ['formato desconhecido', (m: Record<string, unknown>) => ({ ...m, format: 99 })],
    ['livro inexistente', (m: Record<string, unknown>) => ({ ...m, books: [{ ...(m['books'] as object[])[0], id: 'xx' }] })],
    ['ordem errada', (m: Record<string, unknown>) => ({ ...m, books: [{ ...(m['books'] as object[])[0], order: 99 }] })],
    ['totais inconsistentes', (m: Record<string, unknown>) => ({ ...m, totals: { books: 3, chapters: 1, verses: 1, bytes: 1 } })],
    ['caminho de arquivo suspeito', (m: Record<string, unknown>) => ({ ...m, books: [{ ...(m['books'] as object[])[0], file: '../../x.json' }] })],
  ])('rejeita: %s', async (_label, mutate) => {
    const { manifest } = await buildDataset();
    expect(() => validateManifest(mutate(JSON.parse(JSON.stringify(manifest))))).toThrow(BibleInstallError);
  });
});
