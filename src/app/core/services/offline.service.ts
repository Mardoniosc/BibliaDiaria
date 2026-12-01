import { DestroyRef, inject, Service, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

export type ServiceWorkerStatus = 'unsupported' | 'disabled' | 'installing' | 'active';

/** Intervalo entre verificações de nova versão do app. */
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

/**
 * Estado de conectividade, do Service Worker e das atualizações do app.
 */
@Service()
export class OfflineService {
  private readonly swUpdate = inject(SwUpdate);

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
   * Confere se todos os arquivos que o Service Worker deve pré-carregar
   * (app shell, scripts, estilos, fontes, ícones) já estão no Cache Storage.
   * O SW estar ativo NÃO garante isso.
   */
  async checkAppShellCached(): Promise<{ cached: number; total: number } | null> {
    if (!this.swUpdate.isEnabled || typeof caches === 'undefined') return null;
    try {
      const res = await fetch(new URL('ngsw.json', document.baseURI).href + '?ngsw-cache-bust=' + Date.now());
      const manifest = (await res.json()) as { assetGroups: { installMode: string; urls: string[] }[] };
      const urls = manifest.assetGroups.filter((g) => g.installMode === 'prefetch').flatMap((g) => g.urls);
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
