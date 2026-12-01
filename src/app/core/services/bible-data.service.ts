import { inject, Service } from '@angular/core';

import { BOOK_CATALOG, type CatalogBook, getCatalogBook } from '../data/book-catalog';
import { APP_DB } from '../db/app-db.token';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import type { PassageRef } from '../models/passage-ref.model';

export interface ChapterContent {
  readonly book: CatalogBook;
  readonly chapter: number;
  readonly verses: readonly BibleVerseRecord[];
  readonly note?: string;
}

/**
 * Consultas à Bíblia instalada no IndexedDB. Carrega somente o capítulo
 * pedido (nunca a Bíblia inteira em memória).
 */
@Service()
export class BibleDataService {
  private readonly db = inject(APP_DB);

  readonly books = BOOK_CATALOG;

  getBook(id: string): CatalogBook | undefined {
    return getCatalogBook(id);
  }

  isValidChapter(bookId: string, chapter: number): boolean {
    const book = getCatalogBook(bookId);
    return !!book && Number.isInteger(chapter) && chapter >= 1 && chapter <= book.chapterCount;
  }

  /** Capítulo completo, ou null se não existir / ainda não instalado. */
  async getChapter(bookId: string, chapter: number): Promise<ChapterContent | null> {
    const book = getCatalogBook(bookId);
    if (!book || !this.isValidChapter(bookId, chapter)) return null;
    const [meta, verses] = await Promise.all([
      this.db.chapters.get([bookId, chapter]),
      this.db.verses.where('[bookId+chapter]').equals([bookId, chapter]).sortBy('vid'),
    ]);
    if (!meta || verses.length === 0) return null;
    return { book, chapter, verses, ...(meta.note ? { note: meta.note } : {}) };
  }

  /** Números de versículo existentes no capítulo (a numeração pode ter lacunas). */
  async getVerseNumbers(bookId: string, chapter: number): Promise<readonly number[] | null> {
    const meta = await this.db.chapters.get([bookId, chapter]);
    return meta?.verseNumbers ?? null;
  }

  /** Versículos de uma passagem (capítulo inteiro se não houver intervalo). */
  async getPassage(ref: PassageRef): Promise<readonly BibleVerseRecord[]> {
    const content = await this.getChapter(ref.bookId, ref.chapter);
    if (!content) return [];
    if (ref.verseStart === undefined) return content.verses;
    const end = ref.verseEnd ?? ref.verseStart;
    return content.verses.filter((v) => v.verse >= ref.verseStart! && v.verse <= end);
  }

  /** Capítulo anterior/seguinte, atravessando livros (Gn 50 → Ex 1). */
  neighbors(bookId: string, chapter: number): { prev: PassageRef | null; next: PassageRef | null } {
    const book = getCatalogBook(bookId);
    if (!book) return { prev: null, next: null };
    let prev: PassageRef | null = null;
    let next: PassageRef | null = null;
    if (chapter > 1) prev = { bookId, chapter: chapter - 1 };
    else if (book.order > 1) {
      const p = BOOK_CATALOG[book.order - 2];
      prev = { bookId: p.id, chapter: p.chapterCount };
    }
    if (chapter < book.chapterCount) next = { bookId, chapter: chapter + 1 };
    else if (book.order < BOOK_CATALOG.length) next = { bookId: BOOK_CATALOG[book.order].id, chapter: 1 };
    return { prev, next };
  }
}
