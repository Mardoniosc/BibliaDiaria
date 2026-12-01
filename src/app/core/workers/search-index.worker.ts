/// <reference lib="webworker" />
/**
 * Web Worker que constrói o índice de busca (≈ 35 mil versículos) sem travar a interface.
 */
import { AppDb } from '../db/app-db';
import { buildSearchIndex } from '../search/search-index-builder';
import type { SearchIndexWorkerRequest, SearchIndexWorkerResponse } from './search-index.messages';

const post = (msg: SearchIndexWorkerResponse) => postMessage(msg);

addEventListener('message', async ({ data }: MessageEvent<SearchIndexWorkerRequest>) => {
  if (data.type !== 'build') return;
  const db = new AppDb(data.dbName);
  try {
    const info = await buildSearchIndex(db, (progress) => post({ type: 'progress', progress }));
    post({ type: 'done', info });
  } catch (error) {
    post({ type: 'error', message: (error as Error).message });
  } finally {
    db.close();
  }
});
