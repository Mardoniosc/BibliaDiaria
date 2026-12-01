/**
 * Importação dos dados bíblicos para o IndexedDB.
 *
 * Módulo sem Angular: roda no Web Worker de instalação (ou na thread
 * principal como alternativa). Regras:
 *  - cada arquivo tem o SHA-256 conferido antes de ser gravado;
 *  - cada livro é gravado numa transação própria e registrado no estado de
 *    importação, o que permite retomar uma instalação interrompida;
 *  - `bibleReady` só é gravado depois de verificar as contagens no banco.
 */
import { getCatalogBook } from '../data/book-catalog';
import type { AppDb } from '../db/app-db';
import type { BibleBook } from '../models/bible-book.model';
import type { BibleChapterRecord } from '../models/bible-chapter.model';
import {
  BIBLE_DATA_FORMAT,
  BIBLE_MANIFEST_FILE,
  type BibleBookFile,
  type BibleManifest,
  type BibleManifestBook,
} from '../models/bible-data-file.model';
import { type BibleVerseRecord, makeVid } from '../models/bible-verse.model';
import { type BibleImportState, type BibleReadyInfo, META_KEYS } from '../models/meta.model';

export type InstallPhase = 'manifest' | 'download' | 'verify' | 'done';

export interface InstallProgress {
  readonly phase: InstallPhase;
  readonly booksDone: number;
  readonly booksTotal: number;
  readonly bytesDone: number;
  readonly bytesTotal: number;
  readonly currentBookId?: string;
}

export type InstallErrorCode = 'network' | 'integrity' | 'format' | 'storage' | 'aborted';

export class BibleInstallError extends Error {
  constructor(
    message: string,
    readonly code: InstallErrorCode,
  ) {
    super(message);
    this.name = 'BibleInstallError';
  }
}

export interface InstallOptions {
  /** URL absoluta da pasta de dados (termina com "/"), ex.: https://site/bible/v1/ */
  readonly baseUrl: string;
  readonly fetchFn?: typeof fetch;
  readonly onProgress?: (p: InstallProgress) => void;
  readonly signal?: AbortSignal;
}

const BIBLE_TABLES = ['books', 'chapters', 'verses', 'search_index'] as const;

function fail(message: string, code: InstallErrorCode): never {
  throw new BibleInstallError(message, code);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Valida a estrutura do manifest (dados vindos da rede nunca são confiáveis). */
export function validateManifest(value: unknown): BibleManifest {
  if (!isRecord(value) || value['format'] !== BIBLE_DATA_FORMAT) fail('Manifesto em formato desconhecido.', 'format');
  const m = value as unknown as BibleManifest;
  if (typeof m.dataVersion !== 'string' || !/^[0-9a-f]{8,64}$/.test(m.dataVersion)) fail('Versão de dados inválida.', 'format');
  if (!Array.isArray(m.books) || m.books.length === 0) fail('Manifesto sem livros.', 'format');
  const ids = new Set<string>();
  for (const raw of m.books as unknown[]) {
    const b = (isRecord(raw) ? raw : {}) as Partial<BibleManifestBook>;
    const ok =
      typeof b.id === 'string' &&
      getCatalogBook(b.id)?.order === b.order &&
      typeof b.file === 'string' &&
      /^books\/[a-z0-9]+\.[0-9a-f]+\.json$/.test(b.file) &&
      typeof b.sha256 === 'string' &&
      /^[0-9a-f]{64}$/.test(b.sha256) &&
      Number.isInteger(b.chapters) &&
      Number.isInteger(b.verses) &&
      Number.isInteger(b.bytes);
    if (!ok || ids.has(b.id!)) fail(`Entrada inválida no manifesto: ${String(b.id ?? '?')}`, 'format');
    ids.add(b.id!);
  }
  const t = m.totals;
  if (
    !isRecord(t as unknown) ||
    t.books !== m.books.length ||
    t.chapters !== m.books.reduce((n, b) => n + b.chapters, 0) ||
    t.verses !== m.books.reduce((n, b) => n + b.verses, 0)
  ) {
    fail('Totais do manifesto inconsistentes.', 'format');
  }
  return m;
}

/** Valida um arquivo de livro contra a entrada do manifesto. */
export function validateBookFile(value: unknown, entry: BibleManifestBook): BibleBookFile {
  if (!isRecord(value) || value['format'] !== BIBLE_DATA_FORMAT || value['id'] !== entry.id) {
    fail(`Arquivo do livro ${entry.id} em formato inesperado.`, 'format');
  }
  const file = value as unknown as BibleBookFile;
  if (!Array.isArray(file.chapters) || file.chapters.length !== entry.chapters) {
    fail(`Livro ${entry.id}: número de capítulos diferente do manifesto.`, 'integrity');
  }
  let verses = 0;
  file.chapters.forEach((c, i) => {
    if (!isRecord(c as unknown) || c.c !== i + 1 || !Array.isArray(c.v) || c.v.length === 0) {
      fail(`Livro ${entry.id}: capítulo ${i + 1} inválido.`, 'format');
    }
    let prev = 0;
    for (const v of c.v) {
      if (!Array.isArray(v) || !Number.isInteger(v[0]) || v[0] <= prev || typeof v[1] !== 'string' || !v[1]) {
        fail(`Livro ${entry.id} ${c.c}: versículo inválido.`, 'format');
      }
      prev = v[0];
      verses++;
    }
  });
  if (verses !== entry.verses) fail(`Livro ${entry.id}: número de versículos diferente do manifesto.`, 'integrity');
  return file;
}

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function fetchOk(fetchFn: typeof fetch, url: string, signal?: AbortSignal): Promise<Response> {
  let res: Response;
  try {
    res = await fetchFn(url, { cache: 'no-cache', signal });
  } catch (error) {
    if (signal?.aborted) fail('Instalação cancelada.', 'aborted');
    fail(`Falha de rede ao baixar ${url.split('/').pop()}.`, 'network');
  }
  if (!res.ok) fail(`O servidor respondeu ${res.status} para ${url.split('/').pop()}.`, 'network');
  return res;
}

export async function fetchManifest(baseUrl: string, fetchFn: typeof fetch = fetch, signal?: AbortSignal): Promise<BibleManifest> {
  const res = await fetchOk(fetchFn, baseUrl + BIBLE_MANIFEST_FILE, signal);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    fail('Manifesto não é um JSON válido.', 'format');
  }
  return validateManifest(json);
}

/** Converte um arquivo de livro em registros do banco. */
export function toRecords(
  file: BibleBookFile,
  entry: BibleManifestBook,
): { book: BibleBook; chapters: BibleChapterRecord[]; verses: BibleVerseRecord[] } {
  const cat = getCatalogBook(entry.id)!;
  const chapters: BibleChapterRecord[] = [];
  const verses: BibleVerseRecord[] = [];
  for (const c of file.chapters) {
    chapters.push({ bookId: cat.id, chapter: c.c, verseNumbers: c.v.map((v) => v[0]), ...(c.note ? { note: c.note } : {}) });
    for (const [n, text] of c.v) {
      verses.push({ vid: makeVid(cat.order, c.c, n), bookId: cat.id, chapter: c.c, verse: n, text });
    }
  }
  return {
    book: {
      id: cat.id,
      order: cat.order,
      testament: cat.testament,
      group: cat.group,
      name: cat.name,
      abbr: cat.abbr,
      chapterCount: chapters.length,
      verseCount: verses.length,
    },
    chapters,
    verses,
  };
}

export async function getReadyInfo(db: AppDb): Promise<BibleReadyInfo | null> {
  const rec = await db.meta.get(META_KEYS.bibleReady);
  return (rec?.value as BibleReadyInfo | undefined) ?? null;
}

/** Confere no banco se tudo o que o manifesto descreve está presente. */
export async function verifyInstalledBible(db: AppDb, manifest: BibleManifest): Promise<BibleReadyInfo> {
  const [books, chapters, verses] = await Promise.all([db.books.count(), db.chapters.count(), db.verses.count()]);
  if (books !== manifest.totals.books || chapters !== manifest.totals.chapters || verses !== manifest.totals.verses) {
    fail(
      `Verificação falhou: ${books}/${manifest.totals.books} livros, ${chapters}/${manifest.totals.chapters} capítulos, ${verses}/${manifest.totals.verses} versículos.`,
      'integrity',
    );
  }
  const stored = new Map((await db.books.toArray()).map((b) => [b.id, b]));
  for (const entry of manifest.books) {
    const b = stored.get(entry.id);
    if (!b || b.verseCount !== entry.verses || b.chapterCount !== entry.chapters) {
      fail(`Verificação falhou no livro ${entry.id}.`, 'integrity');
    }
  }
  return {
    dataVersion: manifest.dataVersion,
    verifiedAt: Date.now(),
    books,
    chapters,
    verses,
    bytes: manifest.totals.bytes,
  };
}

/**
 * Instala (ou retoma, ou atualiza) a Bíblia no IndexedDB.
 * Idempotente: se a mesma versão já estiver pronta, apenas confirma.
 */
export async function installBible(db: AppDb, options: InstallOptions): Promise<BibleReadyInfo> {
  const fetchFn = options.fetchFn ?? fetch.bind(globalThis);
  const report = options.onProgress ?? (() => undefined);
  const { signal } = options;

  report({ phase: 'manifest', booksDone: 0, booksTotal: 0, bytesDone: 0, bytesTotal: 0 });
  const manifest = await fetchManifest(options.baseUrl, fetchFn, signal);
  const total = { books: manifest.books.length, bytes: manifest.totals.bytes };

  const ready = await getReadyInfo(db);
  if (ready?.dataVersion === manifest.dataVersion) {
    report({ phase: 'done', booksDone: total.books, booksTotal: total.books, bytesDone: total.bytes, bytesTotal: total.bytes });
    return ready;
  }

  // Nova versão (ou primeira instalação): começa do zero, preservando os dados pessoais.
  let state = (await db.meta.get(META_KEYS.bibleImportState))?.value as BibleImportState | undefined;
  if (state?.dataVersion !== manifest.dataVersion) {
    state = { dataVersion: manifest.dataVersion, importedBooks: [] };
    try {
      await db.transaction('rw', [...BIBLE_TABLES, 'meta'], async () => {
        await Promise.all(BIBLE_TABLES.map((t) => db.table(t).clear()));
        await db.meta.delete(META_KEYS.bibleReady);
        await db.meta.put({ key: META_KEYS.bibleImportState, value: state });
      });
    } catch (error) {
      fail(`Não foi possível preparar o armazenamento local: ${(error as Error).message}`, 'storage');
    }
  }

  const imported = new Set(state.importedBooks);
  let bytesDone = manifest.books.filter((b) => imported.has(b.id)).reduce((n, b) => n + b.bytes, 0);
  report({ phase: 'download', booksDone: imported.size, booksTotal: total.books, bytesDone, bytesTotal: total.bytes });

  for (const entry of manifest.books) {
    if (imported.has(entry.id)) continue;
    if (signal?.aborted) fail('Instalação cancelada.', 'aborted');

    const res = await fetchOk(fetchFn, options.baseUrl + entry.file, signal);
    const buffer = await res.arrayBuffer();
    if ((await sha256Hex(buffer)) !== entry.sha256) {
      fail(`O arquivo do livro ${entry.id} está corrompido (hash não confere).`, 'integrity');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(new TextDecoder('utf-8').decode(buffer));
    } catch {
      fail(`O arquivo do livro ${entry.id} não é um JSON válido.`, 'format');
    }
    const file = validateBookFile(parsed, entry);
    const records = toRecords(file, entry);

    imported.add(entry.id);
    const nextState: BibleImportState = { dataVersion: manifest.dataVersion, importedBooks: [...imported] };
    try {
      await db.transaction('rw', ['books', 'chapters', 'verses', 'meta'], async () => {
        await db.verses.bulkPut(records.verses);
        await db.chapters.bulkPut(records.chapters);
        await db.books.put(records.book);
        await db.meta.put({ key: META_KEYS.bibleImportState, value: nextState });
      });
    } catch (error) {
      const name = (error as Error).name;
      const message = name === 'QuotaExceededError' ? 'Espaço de armazenamento insuficiente no dispositivo.' : (error as Error).message;
      fail(`Não foi possível gravar o livro ${entry.id}: ${message}`, 'storage');
    }
    bytesDone += entry.bytes;
    report({
      phase: 'download',
      booksDone: imported.size,
      booksTotal: total.books,
      bytesDone,
      bytesTotal: total.bytes,
      currentBookId: entry.id,
    });
  }

  report({ phase: 'verify', booksDone: total.books, booksTotal: total.books, bytesDone: total.bytes, bytesTotal: total.bytes });
  const info = await verifyInstalledBible(db, manifest);
  await db.meta.put({ key: META_KEYS.bibleReady, value: info });
  report({ phase: 'done', booksDone: total.books, booksTotal: total.books, bytesDone: total.bytes, bytesTotal: total.bytes });
  return info;
}
