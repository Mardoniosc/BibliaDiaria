/**
 * Construção do índice invertido de busca (termo → versículos) a partir dos
 * versículos instalados. Sem Angular: roda no Web Worker ou, sem suporte, na
 * thread principal.
 */
import type { AppDb } from '../db/app-db';
import type { SearchTokenRecord } from '../models/bible-verse.model';
import { META_KEYS, type BibleReadyInfo, type SearchIndexInfo } from '../models/meta.model';
import { indexTerms } from './text-search';

export interface IndexProgress {
  readonly done: number;
  readonly total: number;
}

/** Índice atual, se existir e corresponder à versão instalada da Bíblia. */
export async function getSearchIndexInfo(db: AppDb): Promise<SearchIndexInfo | null> {
  const [index, ready] = await Promise.all([db.meta.get(META_KEYS.searchIndex), db.meta.get(META_KEYS.bibleReady)]);
  const info = index?.value as SearchIndexInfo | undefined;
  const bible = ready?.value as BibleReadyInfo | undefined;
  return info && bible && info.dataVersion === bible.dataVersion ? info : null;
}

/**
 * (Re)constrói o índice. Lê os versículos em lotes e grava tudo em uma única
 * transação no final; o resumo só é gravado depois, então um índice
 * interrompido nunca é considerado pronto.
 */
export async function buildSearchIndex(db: AppDb, onProgress?: (p: IndexProgress) => void): Promise<SearchIndexInfo> {
  const ready = (await db.meta.get(META_KEYS.bibleReady))?.value as BibleReadyInfo | undefined;
  if (!ready) throw new Error('A Bíblia ainda não está instalada.');
  const total = await db.verses.count();
  const postings = new Map<string, number[]>();
  let done = 0;
  // Ordem por vid: as listas já saem ordenadas.
  await db.verses.orderBy('vid').each((verse) => {
    for (const term of new Set(indexTerms(verse.text))) {
      let list = postings.get(term);
      if (!list) postings.set(term, (list = []));
      list.push(verse.vid);
    }
    done++;
    if (done % 2000 === 0) onProgress?.({ done, total });
  });
  const records: SearchTokenRecord[] = [];
  let count = 0;
  for (const [token, vids] of postings) {
    records.push({ token, vids: Uint32Array.from(vids) });
    count += vids.length;
  }
  const info: SearchIndexInfo = { dataVersion: ready.dataVersion, terms: records.length, postings: count, builtAt: Date.now() };
  await db.transaction('rw', db.search_index, db.meta, async () => {
    await db.meta.delete(META_KEYS.searchIndex);
    await db.search_index.clear();
    await db.search_index.bulkPut(records);
    await db.meta.put({ key: META_KEYS.searchIndex, value: info });
  });
  onProgress?.({ done: total, total });
  return info;
}
