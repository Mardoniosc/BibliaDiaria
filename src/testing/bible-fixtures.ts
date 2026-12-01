import { sha256Hex } from '../app/core/bible/bible-importer';
import { getCatalogBook } from '../app/core/data/book-catalog';
import { BIBLE_DATA_FORMAT, type BibleBookFile, type BibleManifest } from '../app/core/models/bible-data-file.model';

export const TEST_BASE_URL = 'https://teste.local/bible/v1/';

export interface FixtureBook {
  readonly id: string;
  /** Capítulos: lista de [número, texto]; `note` opcional. */
  readonly chapters: { v: [number, string][]; note?: string }[];
}

/** Livros pequenos (dados sintéticos de teste, não exibidos ao usuário). */
export const DEFAULT_FIXTURE: readonly FixtureBook[] = [
  {
    id: 'rt',
    chapters: [
      { v: [[1, 'Rute um um.'], [2, 'Rute um dois.']] },
      { v: [[1, 'Rute dois um.'], [3, 'Rute dois tres (lacuna no 2).']], note: 'Nota de teste.' },
    ],
  },
  { id: 'ab', chapters: [{ v: [[1, 'Abdias um.'], [2, 'Abdias dois.'], [3, 'Abdias tres.']] }] },
  { id: 'fm', chapters: [{ v: [[1, 'Filemon um.']] }] },
];

export interface Dataset {
  readonly manifest: BibleManifest;
  readonly files: Map<string, string>;
}

export async function buildDataset(books: readonly FixtureBook[] = DEFAULT_FIXTURE, salt = ''): Promise<Dataset> {
  const files = new Map<string, string>();
  const entries = [];
  for (const b of books) {
    const file: BibleBookFile = {
      format: BIBLE_DATA_FORMAT,
      id: b.id,
      chapters: b.chapters.map((c, i) => ({ c: i + 1, v: c.v.map(([n, t]) => [n, t + salt] as const), ...(c.note ? { note: c.note } : {}) })),
    };
    const json = JSON.stringify(file);
    const bytes = new TextEncoder().encode(json);
    const hash = await sha256Hex(bytes.buffer as ArrayBuffer);
    const name = `books/${b.id}.${hash.slice(0, 10)}.json`;
    files.set(name, json);
    entries.push({
      id: b.id,
      order: getCatalogBook(b.id)!.order,
      file: name,
      sha256: hash,
      bytes: bytes.byteLength,
      chapters: b.chapters.length,
      verses: b.chapters.reduce((n, c) => n + c.v.length, 0),
    });
  }
  const manifest: BibleManifest = {
    format: BIBLE_DATA_FORMAT,
    dataVersion: (await sha256Hex(new TextEncoder().encode(entries.map((e) => e.sha256).join(':')).buffer as ArrayBuffer)).slice(0, 16),
    translation: { name: 'Teste', translator: 'Teste', edition: '0' },
    source: { repository: 'teste', commit: 'teste', sha256: '0'.repeat(64) },
    totals: {
      books: entries.length,
      chapters: entries.reduce((n, e) => n + e.chapters, 0),
      verses: entries.reduce((n, e) => n + e.verses, 0),
      bytes: entries.reduce((n, e) => n + e.bytes, 0),
    },
    books: entries,
  };
  return { manifest, files };
}

export interface FakeFetch {
  readonly fn: typeof fetch;
  readonly calls: string[];
  /** Faz a próxima requisição que contenha o trecho falhar (rede). */
  failOn(fragment: string | null): void;
  /** Substitui o conteúdo servido para um arquivo. */
  override(path: string, body: string): void;
  setDataset(d: Dataset): void;
}

export function createFakeFetch(dataset: Dataset): FakeFetch {
  let current = dataset;
  let failFragment: string | null = null;
  const overrides = new Map<string, string>();
  const calls: string[] = [];
  const fn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (failFragment && url.includes(failFragment)) throw new TypeError('Failed to fetch');
    const path = url.replace(TEST_BASE_URL, '');
    if (path === 'manifest.json') return new Response(JSON.stringify(current.manifest), { status: 200 });
    const body = overrides.get(path) ?? current.files.get(path);
    return body === undefined ? new Response('not found', { status: 404 }) : new Response(body, { status: 200 });
  }) as typeof fetch;
  return {
    fn,
    calls,
    failOn: (f) => (failFragment = f),
    override: (p, b) => overrides.set(p, b),
    setDataset: (d) => (current = d),
  };
}
