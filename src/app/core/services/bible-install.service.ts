import { DOCUMENT } from '@angular/common';
import { computed, inject, InjectionToken, Service, signal } from '@angular/core';

import { BibleInstallError, fetchManifest, getReadyInfo, type InstallErrorCode, installBible, type InstallProgress } from '../bible/bible-importer';
import { APP_DB } from '../db/app-db.token';
import { BIBLE_DATA_PATH } from '../models/bible-data-file.model';
import type { BibleReadyInfo } from '../models/meta.model';
import type { InstallWorkerRequest, InstallWorkerResponse } from '../workers/bible-install.messages';
import { StorageService } from './storage.service';

export type BibleInstallStatus = 'checking' | 'installing' | 'ready' | 'error';

/** fetch usado na instalação (substituível em testes). */
export const BIBLE_FETCH = new InjectionToken<typeof fetch>('BIBLE_FETCH', {
  providedIn: 'root',
  factory: () => fetch.bind(globalThis),
});

/** Permite desligar o Web Worker (testes; navegadores sem suporte usam a thread principal). */
export const BIBLE_USE_WORKER = new InjectionToken<boolean>('BIBLE_USE_WORKER', {
  providedIn: 'root',
  factory: () => typeof Worker !== 'undefined',
});

const ERROR_MESSAGES: Record<InstallErrorCode, string> = {
  network:
    'Sem conexão com a internet. Conecte-se para baixar a Bíblia (cerca de 5 MB); a instalação continua de onde parou.',
  integrity: 'Os dados baixados não passaram na verificação de integridade. Tente novamente.',
  format: 'Os dados bíblicos recebidos estão em formato inesperado. Atualize o aplicativo e tente novamente.',
  storage: 'Não foi possível gravar a Bíblia no armazenamento do dispositivo. Verifique o espaço livre e tente novamente.',
  aborted: 'A instalação foi cancelada.',
};

/**
 * Orquestra a instalação offline da Bíblia (Web Worker + IndexedDB) e expõe
 * o estado para a interface. A Bíblia só é considerada disponível depois da
 * verificação completa feita pelo importador (`bibleReady`).
 */
@Service()
export class BibleInstallService {
  private readonly db = inject(APP_DB);
  private readonly fetchFn = inject(BIBLE_FETCH);
  private readonly useWorker = inject(BIBLE_USE_WORKER);
  private readonly storage = inject(StorageService);
  private readonly document = inject(DOCUMENT);

  private readonly statusState = signal<BibleInstallStatus>('checking');
  private readonly progressState = signal<InstallProgress | null>(null);
  private readonly infoState = signal<BibleReadyInfo | null>(null);
  private readonly errorState = signal<{ code: InstallErrorCode; message: string; detail: string } | null>(null);
  private running: Promise<BibleReadyInfo | null> | null = null;
  private initialized: Promise<void> | null = null;

  readonly status = this.statusState.asReadonly();
  readonly progress = this.progressState.asReadonly();
  readonly info = this.infoState.asReadonly();
  readonly error = this.errorState.asReadonly();
  /** A Bíblia está instalada E verificada neste dispositivo. */
  readonly ready = computed(() => this.infoState() !== null);
  /** Percentual (0–100) baseado em bytes. */
  readonly percent = computed(() => {
    const p = this.progressState();
    if (!p || !p.bytesTotal) return this.ready() ? 100 : 0;
    return Math.min(100, Math.round((p.bytesDone / p.bytesTotal) * 100));
  });

  get baseUrl(): string {
    return new URL(BIBLE_DATA_PATH, this.document.baseURI).href;
  }

  /**
   * Chamado na inicialização do app: se a Bíblia já estiver pronta, apenas
   * verifica atualizações em segundo plano; senão inicia a instalação.
   */
  init(): Promise<void> {
    this.initialized ??= (async () => {
      const info = await getReadyInfo(this.db).catch(() => null);
      if (info) {
        this.infoState.set(info);
        this.statusState.set('ready');
        void this.checkForUpdate();
      } else {
        await this.install();
      }
    })();
    return this.initialized;
  }

  /** Inicia (ou retoma) a instalação. Chamadas concorrentes compartilham a mesma execução. */
  install(): Promise<BibleReadyInfo | null> {
    this.running ??= this.run().finally(() => (this.running = null));
    return this.running;
  }

  private async checkForUpdate(): Promise<void> {
    try {
      const manifest = await fetchManifest(this.baseUrl, this.fetchFn);
      if (manifest.dataVersion !== this.infoState()?.dataVersion) {
        await this.install();
      }
    } catch {
      // Offline ou servidor indisponível: segue usando a versão instalada.
    }
  }

  private async run(): Promise<BibleReadyInfo | null> {
    const wasReady = this.ready();
    this.statusState.set(wasReady ? 'ready' : 'installing');
    this.errorState.set(null);
    try {
      const info = this.useWorker ? await this.runInWorker() : await this.runInThread();
      this.infoState.set(info);
      this.statusState.set('ready');
      void this.storage.requestPersistence().then(() => this.storage.refresh());
      return info;
    } catch (error) {
      const code: InstallErrorCode = error instanceof BibleInstallError ? error.code : 'storage';
      const detail = (error as Error).message;
      console.error('[BibleInstall]', detail);
      // Relê o estado: numa atualização, o importador limpa a versão anterior
      // antes de baixar a nova, então a Bíblia pode não estar mais disponível.
      const stillReady = await getReadyInfo(this.db).catch(() => null);
      this.infoState.set(stillReady);
      this.errorState.set({ code, message: ERROR_MESSAGES[code], detail });
      this.statusState.set(stillReady ? 'ready' : 'error');
      return null;
    }
  }

  private runInThread(): Promise<BibleReadyInfo> {
    return installBible(this.db, {
      baseUrl: this.baseUrl,
      fetchFn: this.fetchFn,
      onProgress: (p) => this.progressState.set(p),
    });
  }

  private runInWorker(): Promise<BibleReadyInfo> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('../workers/bible-install.worker', import.meta.url), { type: 'module' });
      const finish = () => worker.terminate();
      worker.onmessage = ({ data }: MessageEvent<InstallWorkerResponse>) => {
        if (data.type === 'progress') {
          this.progressState.set(data.progress);
        } else if (data.type === 'done') {
          finish();
          resolve(data.info);
        } else {
          finish();
          reject(new BibleInstallError(data.message, data.code));
        }
      };
      worker.onerror = (event) => {
        finish();
        event.preventDefault();
        // Falha ao iniciar o worker: usa a thread principal.
        this.runInThread().then(resolve, reject);
      };
      const request: InstallWorkerRequest = { type: 'install', baseUrl: this.baseUrl, dbName: this.db.name };
      worker.postMessage(request);
    });
  }
}
