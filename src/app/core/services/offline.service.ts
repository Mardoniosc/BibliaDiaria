import { DestroyRef, inject, Service, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

export type ServiceWorkerStatus = 'unsupported' | 'disabled' | 'installing' | 'active';

/**
 * Estado de conectividade e do Service Worker.
 * (No G3 passa a expor também o estado da instalação dos dados bíblicos.)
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
      destroyRef.onDestroy(() => sub.unsubscribe());
    }
  }

  /** Ativa a nova versão e recarrega a página. */
  async applyUpdate(): Promise<void> {
    if (!this.swUpdate.isEnabled) return;
    await this.swUpdate.activateUpdate();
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
