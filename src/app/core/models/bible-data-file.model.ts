/**
 * Formato dos arquivos de dados bíblicos publicados em `public/bible/v1/`
 * (gerados por `tools/bible/build-bible.ts` e lidos pelo importador do app).
 * Somente tipos e constantes: compartilhado entre Angular e Node.
 */

export const BIBLE_DATA_FORMAT = 1;
export const BIBLE_DATA_PATH = 'bible/v1/';
export const BIBLE_MANIFEST_FILE = 'manifest.json';

/** Capítulo: número, versículos [número, texto] e nota editorial opcional. */
export interface BibleChapterFile {
  readonly c: number;
  readonly v: readonly (readonly [number, string])[];
  readonly note?: string;
}

export interface BibleBookFile {
  readonly format: number;
  readonly id: string;
  readonly chapters: readonly BibleChapterFile[];
}

export interface BibleManifestBook {
  readonly id: string;
  readonly order: number;
  /** Caminho relativo a `bible/v1/`, com hash no nome (cache imutável). */
  readonly file: string;
  /** SHA-256 (hex) dos bytes do arquivo. */
  readonly sha256: string;
  readonly bytes: number;
  readonly chapters: number;
  readonly verses: number;
}

export interface BibleManifest {
  readonly format: number;
  /** Identificador do conteúdo (muda sempre que qualquer livro muda). */
  readonly dataVersion: string;
  readonly translation: {
    readonly name: string;
    readonly translator: string;
    readonly edition: string;
  };
  readonly source: {
    readonly repository: string;
    readonly commit: string;
    readonly sha256: string;
  };
  readonly totals: {
    readonly books: number;
    readonly chapters: number;
    readonly verses: number;
    readonly bytes: number;
  };
  readonly books: readonly BibleManifestBook[];
}
