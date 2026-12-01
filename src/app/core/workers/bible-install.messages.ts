import type { InstallErrorCode, InstallProgress } from '../bible/bible-importer';
import type { BibleReadyInfo } from '../models/meta.model';

export type InstallWorkerRequest =
  | { readonly type: 'install'; readonly baseUrl: string; readonly dbName: string }
  | { readonly type: 'cancel' };

export type InstallWorkerResponse =
  | { readonly type: 'progress'; readonly progress: InstallProgress }
  | { readonly type: 'done'; readonly info: BibleReadyInfo }
  | { readonly type: 'error'; readonly code: InstallErrorCode; readonly message: string };
