import { inject, Service } from '@angular/core';

import { findCompletePassages } from '../bible/passage-rules';
import { BOOK_CATALOG } from '../data/book-catalog';
import { APP_DB } from '../db/app-db.token';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import { META_KEYS } from '../models/meta.model';
import type { PassageRef } from '../models/passage-ref.model';
import { RANDOM_SOURCE } from '../utils/clock';
import { refToSlug } from '../utils/passage-format';
import { BibleDataService } from './bible-data.service';

export type RandomMode = 'versiculo' | 'trecho' | 'passagem' | 'capitulo';

export interface RandomModeInfo {
  readonly id: RandomMode;
  readonly label: string;
  readonly description: string;
  /** Quantidade mínima e máxima de versículos (ausente = capítulo inteiro). */
  readonly size?: readonly [min: number, max: number];
}

export const RANDOM_MODES: readonly RandomModeInfo[] = [
  { id: 'versiculo', label: 'Um versículo', description: '1 versículo', size: [1, 1] },
  { id: 'trecho', label: 'Pequeno trecho', description: '2 a 5 versículos', size: [2, 5] },
  { id: 'passagem', label: 'Passagem maior', description: '6 a 15 versículos', size: [6, 15] },
  { id: 'capitulo', label: 'Capítulo completo', description: 'o capítulo inteiro' },
];

export function isRandomMode(value: unknown): value is RandomMode {
  return RANDOM_MODES.some((m) => m.id === value);
}

/** Quantas referências recentes são evitadas no sorteio. */
export const RECENT_RANDOM_LIMIT = 20;
/** Tentativas (livro → capítulo) antes de desistir. */
const MAX_ATTEMPTS = 60;

function randomInt(rand: () => number, n: number): number {
  return Math.min(n - 1, Math.floor(rand() * n));
}

/**
 * Escolhe, dentro de um capítulo, uma passagem do modo pedido que não corte
 * frases e não esteja em `exclude`. Retorna null se o capítulo não tiver
 * nenhuma passagem adequada.
 */
export function pickFromChapter(
  verses: readonly Pick<BibleVerseRecord, 'bookId' | 'chapter' | 'verse' | 'text'>[],
  mode: RandomMode,
  rand: () => number,
  exclude: ReadonlySet<string> = new Set(),
): PassageRef | null {
  if (verses.length === 0) return null;
  const { bookId, chapter } = verses[0];
  const info = RANDOM_MODES.find((m) => m.id === mode)!;
  if (!info.size) {
    const ref: PassageRef = { bookId, chapter };
    return exclude.has(refToSlug(ref)) ? null : ref;
  }
  const texts = verses.map((v) => v.text);
  const candidates = findCompletePassages(texts, info.size[0], info.size[1])
    .map(([i, j]): PassageRef => ({ bookId, chapter, verseStart: verses[i].verse, verseEnd: verses[j].verse }))
    .filter((ref) => !exclude.has(refToSlug(ref)));
  return candidates.length ? candidates[randomInt(rand, candidates.length)] : null;
}

export interface RandomPassage {
  readonly mode: RandomMode;
  readonly ref: PassageRef;
  readonly verses: readonly BibleVerseRecord[];
}

/**
 * Sorteio de passagens, 100% offline: sorteia o livro, depois um capítulo
 * válido e então uma passagem completa (sem cortar frases) entre os
 * versículos que existem. As últimas referências sorteadas ficam gravadas
 * para não se repetirem em sequência.
 */
@Service()
export class RandomPassageService {
  private readonly db = inject(APP_DB);
  private readonly data = inject(BibleDataService);
  private readonly rand = inject(RANDOM_SOURCE);

  async draw(mode: RandomMode): Promise<RandomPassage> {
    const recent = await this.recent();
    const exclude = new Set(recent);
    // 1) Sorteio direto: livro → capítulo → passagem.
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const book = BOOK_CATALOG[randomInt(this.rand, BOOK_CATALOG.length)];
      const result = await this.tryChapter(book.id, 1 + randomInt(this.rand, book.chapterCount), mode, exclude);
      if (result) return this.finish(result, recent);
    }
    // 2) Caso raro (poucos capítulos elegíveis): percorre a Bíblia a partir de
    // um ponto sorteado, garantindo um resultado sempre que houver algum.
    const offset = randomInt(this.rand, BOOK_CATALOG.length);
    for (let k = 0; k < BOOK_CATALOG.length; k++) {
      const book = BOOK_CATALOG[(offset + k) % BOOK_CATALOG.length];
      for (let chapter = 1; chapter <= book.chapterCount; chapter++) {
        const result = await this.tryChapter(book.id, chapter, mode, exclude);
        if (result) return this.finish(result, recent);
      }
    }
    throw new Error('Não foi possível sortear uma passagem. Verifique se a Bíblia está instalada.');
  }

  private async tryChapter(
    bookId: string,
    chapter: number,
    mode: RandomMode,
    exclude: ReadonlySet<string>,
  ): Promise<RandomPassage | null> {
    const content = await this.data.getChapter(bookId, chapter);
    if (!content) return null;
    const ref = pickFromChapter(content.verses, mode, this.rand, exclude);
    if (!ref) return null;
    const verses =
      ref.verseStart === undefined
        ? content.verses
        : content.verses.filter((v) => v.verse >= ref.verseStart! && v.verse <= ref.verseEnd!);
    return { mode, ref, verses };
  }

  private async finish(result: RandomPassage, recent: readonly string[]): Promise<RandomPassage> {
    await this.remember(result.ref, recent);
    return result;
  }

  /** Slugs das últimas passagens sorteadas (mais recente primeiro). */
  async recent(): Promise<string[]> {
    const rec = await this.db.meta.get(META_KEYS.recentRandom);
    return Array.isArray(rec?.value) ? (rec.value as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  }

  private async remember(ref: PassageRef, recent: readonly string[]): Promise<void> {
    const slug = refToSlug(ref);
    const next = [slug, ...recent.filter((s) => s !== slug)].slice(0, RECENT_RANDOM_LIMIT);
    await this.db.meta.put({ key: META_KEYS.recentRandom, value: next });
  }
}
