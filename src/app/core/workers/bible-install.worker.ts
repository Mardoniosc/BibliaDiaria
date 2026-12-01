/// <reference lib="webworker" />
/**
 * Web Worker de instalação da Bíblia: download, conferência de hash,
 * gravação no IndexedDB e verificação — fora da thread da interface.
 */
import { BibleInstallError, installBible } from '../bible/bible-importer';
import { AppDb } from '../db/app-db';
import type { InstallWorkerRequest, InstallWorkerResponse } from './bible-install.messages';

const post = (msg: InstallWorkerResponse) => postMessage(msg);
let controller: AbortController | null = null;

addEventListener('message', async ({ data }: MessageEvent<InstallWorkerRequest>) => {
  if (data.type === 'cancel') {
    controller?.abort();
    return;
  }
  if (data.type !== 'install' || controller) return;

  controller = new AbortController();
  const db = new AppDb(data.dbName);
  try {
    const info = await installBible(db, {
      baseUrl: data.baseUrl,
      signal: controller.signal,
      onProgress: (progress) => post({ type: 'progress', progress }),
    });
    post({ type: 'done', info });
  } catch (error) {
    const code = error instanceof BibleInstallError ? error.code : 'storage';
    post({ type: 'error', code, message: (error as Error).message });
  } finally {
    db.close();
    controller = null;
  }
});
