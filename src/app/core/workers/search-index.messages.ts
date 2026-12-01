import type { IndexProgress } from '../search/search-index-builder';
import type { SearchIndexInfo } from '../models/meta.model';

export type SearchIndexWorkerRequest = { readonly type: 'build'; readonly dbName: string };

export type SearchIndexWorkerResponse =
  | { readonly type: 'progress'; readonly progress: IndexProgress }
  | { readonly type: 'done'; readonly info: SearchIndexInfo }
  | { readonly type: 'error'; readonly message: string };
