/** Versículo armazenado (tabela `verses`). */
export interface BibleVerseRecord {
  /** Chave numérica ordenável: ordem*1_000_000 + capítulo*1_000 + versículo. */
  readonly vid: number;
  readonly bookId: string;
  readonly chapter: number;
  readonly verse: number;
  readonly text: string;
}

/** Entrada do índice invertido de busca (tabela `search_index`). */
export interface SearchTokenRecord {
  /** Termo normalizado (minúsculas, sem acentos). */
  readonly token: string;
  /** Versículos (vid) que contêm o termo, em ordem crescente (compacto: 4 bytes por item). */
  readonly vids: Uint32Array;
}

const BOOK_FACTOR = 1_000_000;
const CHAPTER_FACTOR = 1_000;

/** Monta a chave numérica de um versículo. */
export function makeVid(bookOrder: number, chapter: number, verse: number): number {
  const valid =
    Number.isInteger(bookOrder) &&
    Number.isInteger(chapter) &&
    Number.isInteger(verse) &&
    bookOrder >= 1 &&
    bookOrder <= 99 &&
    chapter >= 1 &&
    chapter <= 999 &&
    verse >= 1 &&
    verse <= 999;
  if (!valid) {
    throw new RangeError(`Referência fora do intervalo: ${bookOrder}/${chapter}/${verse}`);
  }
  return bookOrder * BOOK_FACTOR + chapter * CHAPTER_FACTOR + verse;
}

/** Decompõe a chave numérica de um versículo. */
export function splitVid(vid: number): { bookOrder: number; chapter: number; verse: number } {
  return {
    bookOrder: Math.floor(vid / BOOK_FACTOR),
    chapter: Math.floor((vid % BOOK_FACTOR) / CHAPTER_FACTOR),
    verse: vid % CHAPTER_FACTOR,
  };
}
