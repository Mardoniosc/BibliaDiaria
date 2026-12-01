import { computed, effect, inject, InjectionToken, Service, signal } from '@angular/core';

import { getCatalogBook, getCatalogBookByOrder } from '../data/book-catalog';
import { APP_DB } from '../db/app-db.token';
import type { Testament } from '../models/bible-book.model';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import type { SearchIndexInfo } from '../models/meta.model';
import type { PassageRef } from '../models/passage-ref.model';
import { hebrewPsalmToVulgate, parseReference } from '../search/reference-parser';
import { buildSearchIndex, getSearchIndexInfo, type IndexProgress } from '../search/search-index-builder';
import {
  containsPhrase,
  highlightSegments,
  intersectSorted,
  type ParsedQuery,
  parseQuery,
  type TextSegment,
  unionSorted,
} from '../search/text-search';
import { formatRef } from '../utils/passage-format';
import type { SearchIndexWorkerRequest, SearchIndexWorkerResponse } from '../workers/search-index.messages';
import { BibleDataService } from './bible-data.service';
import { BibleInstallService } from './bible-install.service';

/** Permite desligar o Web Worker do índice (testes; navegadores sem suporte). */
export const SEARCH_USE_WORKER = new InjectionToken<boolean>('SEARCH_USE_WORKER', {
  providedIn: 'root',
  factory: () => typeof Worker !== 'undefined',
});

export type SearchIndexStatus = 'idle' | 'building' | 'ready' | 'error';
export type TestamentFilter = 'all' | Testament;

export interface TextSearchHit {
  readonly verse: BibleVerseRecord;
  readonly ref: PassageRef;
  readonly label: string;
  readonly segments: readonly TextSegment[];
}

export interface TextSearchResult {
  readonly query: ParsedQuery;
  readonly total: number;
  readonly hits: readonly TextSearchHit[];
  /** Consulta só com palavras muito comuns (ex.: "de que"). */
  readonly tooCommon: boolean;
}

export interface ReferenceResult {
  readonly label: string;
  readonly link: readonly (string | number)[];
  readonly queryParams: Record<string, string>;
  /** Primeiro versículo da passagem (para reconhecer o texto). */
  readonly preview?: string;
  readonly note?: string;
}

/** Máximo de termos aceitos na busca por prefixo do último termo. */
const PREFIX_TOKEN_LIMIT = 80;
const PHRASE_BATCH = 500;

/**
 * Busca offline: mantém o índice invertido (construído num Web Worker após a
 * instalação da Bíblia) e responde buscas por palavras, frases e referências.
 */
@Service()
export class SearchService {
  private readonly db = inject(APP_DB);
  private readonly data = inject(BibleDataService);
  private readonly install = inject(BibleInstallService);
  private readonly useWorker = inject(SEARCH_USE_WORKER);

  private readonly statusState = signal<SearchIndexStatus>('idle');
  private readonly progressState = signal<IndexProgress | null>(null);
  private readonly infoState = signal<SearchIndexInfo | null>(null);
  private building: Promise<void> | null = null;

  readonly status = this.statusState.asReadonly();
  readonly info = this.infoState.asReadonly();
  readonly ready = computed(() => this.statusState() === 'ready');
  readonly percent = computed(() => {
    const p = this.progressState();
    return p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  });

  constructor() {
    // Constrói (ou reconstrói, após atualização dos dados) o índice quando a Bíblia fica pronta.
    effect(() => {
      const version = this.install.info()?.dataVersion;
      if (this.install.ready() && version) void this.ensureIndex();
    });
  }

  /** Garante um índice atualizado para a Bíblia instalada. */
  ensureIndex(): Promise<void> {
    this.building ??= this.doEnsure().finally(() => (this.building = null));
    return this.building;
  }

  private async doEnsure(): Promise<void> {
    const existing = await getSearchIndexInfo(this.db).catch(() => null);
    if (existing) {
      this.infoState.set(existing);
      this.statusState.set('ready');
      return;
    }
    this.statusState.set('building');
    this.progressState.set(null);
    try {
      const info = this.useWorker ? await this.buildInWorker() : await buildSearchIndex(this.db, (p) => this.progressState.set(p));
      this.infoState.set(info);
      this.statusState.set('ready');
    } catch (error) {
      console.error('[Search] Falha ao construir o índice.', error);
      this.statusState.set('error');
    }
  }

  private buildInWorker(): Promise<SearchIndexInfo> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('../workers/search-index.worker', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<SearchIndexWorkerResponse>) => {
        if (data.type === 'progress') return this.progressState.set(data.progress);
        worker.terminate();
        if (data.type === 'done') resolve(data.info);
        else reject(new Error(data.message));
      };
      worker.onerror = (event) => {
        event.preventDefault();
        worker.terminate();
        buildSearchIndex(this.db, (p) => this.progressState.set(p)).then(resolve, reject);
      };
      const request: SearchIndexWorkerRequest = { type: 'build', dbName: this.db.name };
      worker.postMessage(request);
    });
  }

  // --- Busca por palavras e frases ---------------------------------------------

  async searchText(
    raw: string,
    options: { testament?: TestamentFilter; offset?: number; limit?: number } = {},
  ): Promise<TextSearchResult> {
    const query = parseQuery(raw);
    const empty = (tooCommon: boolean): TextSearchResult => ({ query, total: 0, hits: [], tooCommon });
    if (query.terms.length === 0) return empty(raw.trim().length > 0);

    const exactTerms = query.terms.filter((t) => t !== query.prefix);
    const lists: ArrayLike<number>[] = [];
    const exactRecords = await this.db.search_index.bulkGet([...exactTerms]);
    for (const rec of exactRecords) {
      if (!rec) return empty(false);
      lists.push(rec.vids);
    }
    if (query.prefix) {
      const matches = await this.db.search_index.where('token').startsWith(query.prefix).limit(PREFIX_TOKEN_LIMIT).toArray();
      if (matches.length === 0) return empty(false);
      lists.push(unionSorted(matches.map((m) => m.vids)));
    }
    let candidates = intersectSorted(lists);

    const testament = options.testament ?? 'all';
    if (testament !== 'all') {
      candidates = candidates.filter((vid) => getCatalogBookByOrder(Math.floor(vid / 1_000_000))?.testament === testament);
    }
    if (query.phrase) {
      const kept: number[] = [];
      for (let i = 0; i < candidates.length; i += PHRASE_BATCH) {
        const verses = await this.db.verses.bulkGet(candidates.slice(i, i + PHRASE_BATCH));
        for (const v of verses) if (v && containsPhrase(v.text, query.phrase)) kept.push(v.vid);
      }
      candidates = kept;
    }

    const offset = options.offset ?? 0;
    const limit = options.limit ?? 30;
    const verses = await this.db.verses.bulkGet(candidates.slice(offset, offset + limit));
    const hits = verses
      .filter((v): v is BibleVerseRecord => !!v)
      .map((verse) => {
        const ref: PassageRef = { bookId: verse.bookId, chapter: verse.chapter, verseStart: verse.verse, verseEnd: verse.verse };
        return { verse, ref, label: formatRef(ref), segments: highlightSegments(verse.text, query) };
      });
    return { query, total: candidates.length, hits, tooCommon: false };
  }

  // --- Busca por referência ----------------------------------------------------

  async searchReferences(raw: string): Promise<ReferenceResult[]> {
    const parsed = parseReference(raw);
    if (!parsed) return [];
    const book = getCatalogBook(parsed.bookId)!;
    if (parsed.chapter === undefined) {
      return [{ label: book.fullName, link: ['/biblia', book.id], queryParams: {}, note: `${book.chapterCount} capítulos` }];
    }
    const results: ReferenceResult[] = [];
    const direct = await this.passageResult(book.id, parsed.chapter, parsed.verseStart, parsed.verseEnd);
    const alternatives = book.id === 'sl' ? hebrewPsalmToVulgate(parsed.chapter).filter((c) => c !== parsed.chapter) : [];
    if (direct) {
      results.push(alternatives.length ? { ...direct, note: 'Numeração desta tradução (Vulgata)' } : direct);
    }
    for (const c of alternatives) {
      // Na conversão, os números dos versículos podem mudar: abre o salmo inteiro.
      const alt = await this.passageResult('sl', c);
      if (alt) results.push({ ...alt, note: `Corresponde ao Salmo ${parsed.chapter} na numeração hebraica, usada em muitas Bíblias` });
    }
    return results;
  }

  private async passageResult(bookId: string, chapter: number, start?: number, end?: number): Promise<ReferenceResult | null> {
    if (!this.data.isValidChapter(bookId, chapter)) return null;
    const numbers = await this.data.getVerseNumbers(bookId, chapter);
    if (!numbers) return null;
    let ref: PassageRef = { bookId, chapter };
    let note: string | undefined;
    if (start !== undefined) {
      const existing = numbers.filter((n) => n >= start && n <= (end ?? start));
      if (existing.length) ref = { bookId, chapter, verseStart: existing[0], verseEnd: existing.at(-1) };
      else note = `O versículo ${start} não existe nesta tradução; veja o capítulo inteiro`;
    }
    const verses = await this.data.getPassage(ref);
    const first = verses[0]?.text ?? '';
    const preview = first.length > 160 ? `${first.slice(0, first.lastIndexOf(' ', 160))}…` : first;
    return {
      label: formatRef(ref),
      link: ['/biblia', bookId, chapter],
      queryParams: ref.verseStart !== undefined ? { v: ref.verseStart === ref.verseEnd ? `${ref.verseStart}` : `${ref.verseStart}-${ref.verseEnd}` } : {},
      preview,
      ...(note ? { note } : {}),
    };
  }
}
