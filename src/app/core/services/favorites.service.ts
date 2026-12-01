import { inject, Service, signal } from '@angular/core';

import { APP_DB } from '../db/app-db.token';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import type { FavoriteRecord } from '../models/favorite.model';
import type { PassageRef } from '../models/passage-ref.model';
import { words } from '../search/text-search';
import { CLOCK } from '../utils/clock';
import { newId } from '../utils/id';
import { formatRef } from '../utils/passage-format';
import { BibleDataService } from './bible-data.service';

/** Intervalo concreto de versículos (capítulo inteiro vira primeiro–último). */
export interface VerseRange {
  readonly bookId: string;
  readonly chapter: number;
  readonly verseStart: number;
  readonly verseEnd: number;
}

/** Favoritos: versículos e intervalos salvos no dispositivo (tabela `favorites`). */
@Service()
export class FavoritesService {
  private readonly db = inject(APP_DB);
  private readonly data = inject(BibleDataService);
  private readonly clock = inject(CLOCK);
  private readonly revision = signal(0);

  /** Muda a cada alteração; telas o usam para recarregar. */
  readonly changes = this.revision.asReadonly();

  /** Avisa as telas de que os dados mudaram por fora (ex.: restauração de backup). */
  notifyChanged(): void {
    this.revision.update((n) => n + 1);
  }

  private bump(): void {
    this.revision.update((n) => n + 1);
  }

  /** Converte uma referência (com ou sem versículos) num intervalo concreto. */
  async resolve(ref: PassageRef, verses?: readonly BibleVerseRecord[]): Promise<{ range: VerseRange; verses: readonly BibleVerseRecord[] } | null> {
    const list = verses?.length ? verses : await this.data.getPassage(ref);
    if (!list.length) return null;
    return {
      range: { bookId: ref.bookId, chapter: ref.chapter, verseStart: list[0].verse, verseEnd: list[list.length - 1].verse },
      verses: list,
    };
  }

  async find(range: VerseRange): Promise<FavoriteRecord | undefined> {
    return this.db.favorites
      .where('[bookId+chapter+verseStart]')
      .equals([range.bookId, range.chapter, range.verseStart])
      .filter((f) => f.verseEnd === range.verseEnd)
      .first();
  }

  async isFavorite(ref: PassageRef, verses?: readonly BibleVerseRecord[]): Promise<boolean> {
    const resolved = await this.resolve(ref, verses);
    return !!resolved && !!(await this.find(resolved.range));
  }

  /** Salva o texto junto (exibição e pesquisa rápidas na lista de favoritos). */
  async add(ref: PassageRef, verses?: readonly BibleVerseRecord[]): Promise<FavoriteRecord> {
    const resolved = await this.resolve(ref, verses);
    if (!resolved) throw new Error('Passagem não encontrada.');
    const existing = await this.find(resolved.range);
    if (existing) return existing;
    const record: FavoriteRecord = {
      id: newId(),
      ...resolved.range,
      text: resolved.verses.map((v) => v.text).join(' '),
      createdAt: this.clock(),
    };
    await this.db.favorites.add(record);
    this.bump();
    return record;
  }

  /** Alterna: retorna true se a passagem ficou favoritada. */
  async toggle(ref: PassageRef, verses?: readonly BibleVerseRecord[]): Promise<boolean> {
    const resolved = await this.resolve(ref, verses);
    if (!resolved) throw new Error('Passagem não encontrada.');
    const existing = await this.find(resolved.range);
    if (existing) {
      await this.remove(existing.id);
      return false;
    }
    await this.add(ref, resolved.verses);
    return true;
  }

  async remove(id: string): Promise<void> {
    await this.db.favorites.delete(id);
    this.bump();
  }

  /** Desfaz uma remoção (recoloca o mesmo registro). */
  async restore(record: FavoriteRecord): Promise<void> {
    await this.db.favorites.put(record);
    this.bump();
  }

  /** Mais recentes primeiro. */
  async list(limit?: number): Promise<FavoriteRecord[]> {
    const query = this.db.favorites.orderBy('createdAt').reverse();
    return limit ? query.limit(limit).toArray() : query.toArray();
  }

  /** Favoritos que tocam um capítulo (para marcar os versículos no leitor). */
  async forChapter(bookId: string, chapter: number): Promise<FavoriteRecord[]> {
    return this.db.favorites.where('bookId').equals(bookId).filter((f) => f.chapter === chapter).toArray();
  }

  /** Pesquisa por palavras no texto ou na referência (sem acentos, todas as palavras). */
  async search(query: string): Promise<FavoriteRecord[]> {
    const all = await this.list();
    return all.filter((f) => matchesAll(`${formatRef(f)} ${f.text}`, query));
  }
}

/** Todas as palavras da consulta aparecem no texto (prefixo para a última)? */
export function matchesAll(text: string, query: string): boolean {
  const q = words(query);
  if (q.length === 0) return true;
  const haystack = words(text);
  const last = q.length - 1;
  return q.every((term, i) => haystack.some((w) => (i === last ? w.startsWith(term) : w === term)));
}

