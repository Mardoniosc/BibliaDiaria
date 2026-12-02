import { DestroyRef, inject, Service, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

import { APP_DB } from '../db/app-db.token';
import { META_KEYS } from '../models/meta.model';

export type ServiceWorkerStatus = 'unsupported' | 'disabled' | 'installing' | 'active';

/** Intervalo entre verificações de nova versão do app. */
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

/**
 * Estado de conectividade, do Service Worker e das atualizações do app.
 */
@Service()
export class OfflineService {
  private readonly swUpdate = inject(SwUpdate);
  private readonly db = inject(APP_DB);

  private readonly onlineState = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  private readonly swState = signal<ServiceWorkerStatus>('installing');
  private readonly updateReadyState = signal(false);

  readonly online = this.onlineState.asReadonly();
  readonly serviceWorker = this.swState.asReadonly();
  /** Há uma nova versão do app pronta para ser ativada. */
  readonly updateReady = this.updateReadyState.asReadonly();

  constructor() {
    const destroyRef = inject(DestroyRef);
    const setOnline = () => this.onlineState.set(true);
    const setOffline = () => this.onlineState.set(false);
    window.addEventListener('online', setOnline);
    window.addEventListener('offline', setOffline);
    destroyRef.onDestroy(() => {
      window.removeEventListener('online', setOnline);
      window.removeEventListener('offline', setOffline);
    });

    this.trackServiceWorker();

    if (this.swUpdate.isEnabled) {
      const sub = this.swUpdate.versionUpdates.subscribe((event) => {
        if (event.type === 'VERSION_READY') this.updateReadyState.set(true);
      });
      // Estado irrecuperável (ex.: arquivos da versão em uso removidos do servidor): recarregar resolve.
      const broken = this.swUpdate.unrecoverable.subscribe(() => this.updateReadyState.set(true));
      // Procura nova versão ao abrir, periodicamente e ao voltar para o app.
      void this.checkForUpdate();
      const interval = setInterval(() => void this.checkForUpdate(), UPDATE_CHECK_MS);
      const onVisible = () => document.visibilityState === 'visible' && void this.checkForUpdate();
      document.addEventListener('visibilitychange', onVisible);
      destroyRef.onDestroy(() => {
        sub.unsubscribe();
        broken.unsubscribe();
        clearInterval(interval);
        document.removeEventListener('visibilitychange', onVisible);
      });
    }
  }

  /** Pergunta ao Service Worker se há uma nova versão (true = nova versão baixada). */
  async checkForUpdate(): Promise<boolean> {
    if (!this.swUpdate.isEnabled || !this.onlineState()) return false;
    try {
      return await this.swUpdate.checkForUpdate();
    } catch {
      return false;
    }
  }

  /**
   * Acompanha o download do app shell até terminar (ou até `signal` abortar),
   * avisando o progresso. Numa conexão real, o Service Worker pode levar minutos
   * e entregar os arquivos de uma vez só no fim: por isso não há prazo máximo.
   */
  async watchAppShell(
    onProgress: (progress: { cached: number; total: number }) => void,
    signal: AbortSignal,
    intervalMs = 1000,
  ): Promise<{ cached: number; total: number } | null> {
    let result = await this.checkAppShellCached();
    while (result && result.cached < result.total && !signal.aborted) {
      onProgress(result);
      await new Promise((r) => setTimeout(r, intervalMs));
      if (signal.aborted) break;
      result = await this.checkAppShellCached();
    }
    return result;
  }

  /**
   * Confere se todos os arquivos que o Service Worker deve pré-carregar
   * (app shell, scripts, estilos, fontes, ícones) já estão no Cache Storage.
   * O SW estar ativo NÃO garante isso.
   */
  async checkAppShellCached(): Promise<{ cached: number; total: number } | null> {
    if (!this.swUpdate.isEnabled || typeof caches === 'undefined') return null;
    try {
      const urls = await this.appShellUrls();
      if (!urls) return null;
      let cached = 0;
      for (const url of urls) {
        // As URLs do ngsw.json já incluem o base href (ex.: "/biblia-diaria/main.js"
        // quando publicado numa subpasta): resolvem-se a partir da origem.
        if (await caches.match(new URL(url, document.baseURI).href)) cached++;
      }
      return { cached, total: urls.length };
    } catch {
      return null;
    }
  }

  /**
   * Lista dos arquivos que o Service Worker pré-carrega (do ngsw.json). O
   * ngsw.json vem sempre da rede; a última lista obtida fica guardada no
   * IndexedDB para que a conferência funcione também SEM internet — que é
   * justamente quando ela mais importa.
   */
  private async appShellUrls(): Promise<string[] | null> {
    try {
      const res = await fetch(new URL('ngsw.json', document.baseURI).href + '?ngsw-cache-bust=' + Date.now());
      if (!res.ok) throw new Error(`ngsw.json: HTTP ${res.status}`);
      const manifest = (await res.json()) as { assetGroups: { installMode: string; urls: string[] }[] };
      const urls = manifest.assetGroups.filter((g) => g.installMode === 'prefetch').flatMap((g) => g.urls);
      void this.db.meta.put({ key: META_KEYS.appShellUrls, value: urls }).catch(() => undefined);
      return urls;
    } catch {
      const saved = await this.db.meta.get(META_KEYS.appShellUrls).catch(() => undefined);
      return Array.isArray(saved?.value) ? (saved.value as unknown[]).filter((u): u is string => typeof u === 'string') : null;
    }
  }

  /** Ativa a nova versão e recarrega a página. */
  async applyUpdate(): Promise<void> {
    if (this.swUpdate.isEnabled) {
      try {
        await this.swUpdate.activateUpdate();
      } catch {
        // Mesmo sem ativar (estado irrecuperável), recarregar busca a versão atual.
      }
    }
    document.location.reload();
  }

  private trackServiceWorker(): void {
    if (!('serviceWorker' in navigator)) {
      this.swState.set('unsupported');
      return;
    }
    if (!this.swUpdate.isEnabled) {
      this.swState.set('disabled');
      return;
    }
    const container = navigator.serviceWorker;
    const update = () => this.swState.set(container.controller ? 'active' : 'installing');
    update();
    container.addEventListener('controllerchange', update);
    container.ready.then(update).catch(() => undefined);
  }
}
