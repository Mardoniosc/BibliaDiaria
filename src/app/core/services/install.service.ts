import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Service, signal } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform = 'ios' | 'android' | 'desktop';

/**
 * Instalação da PWA: guarda o evento `beforeinstallprompt` (Chrome, Edge,
 * Android) para oferecer o botão "Instalar aplicativo"; no iOS a instalação
 * é manual (Compartilhar → Adicionar à Tela de Início).
 */
@Service()
export class InstallService {
  private readonly document = inject(DOCUMENT);
  private prompt: BeforeInstallPromptEvent | null = null;

  private readonly canInstallState = signal(false);
  private readonly installedState = signal(this.isStandalone());

  readonly canInstall = this.canInstallState.asReadonly();
  readonly installed = this.installedState.asReadonly();
  readonly platform: InstallPlatform = this.detectPlatform();

  constructor() {
    const win = this.document.defaultView;
    if (!win) return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      this.prompt = event as BeforeInstallPromptEvent;
      this.canInstallState.set(true);
    };
    const onInstalled = () => {
      this.prompt = null;
      this.canInstallState.set(false);
      this.installedState.set(true);
    };
    win.addEventListener('beforeinstallprompt', onPrompt);
    win.addEventListener('appinstalled', onInstalled);
    inject(DestroyRef).onDestroy(() => {
      win.removeEventListener('beforeinstallprompt', onPrompt);
      win.removeEventListener('appinstalled', onInstalled);
    });
  }

  /** Abre o diálogo de instalação do navegador. */
  async install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    const event = this.prompt;
    if (!event) return 'unavailable';
    await event.prompt();
    const { outcome } = await event.userChoice;
    this.prompt = null;
    this.canInstallState.set(false);
    if (outcome === 'accepted') this.installedState.set(true);
    return outcome;
  }

  private isStandalone(): boolean {
    const win = this.document.defaultView;
    if (!win) return false;
    const nav = win.navigator as Navigator & { standalone?: boolean };
    return win.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
  }

  private detectPlatform(): InstallPlatform {
    const ua = this.document.defaultView?.navigator.userAgent ?? '';
    // iPadOS se apresenta como Mac, mas tem toque.
    const touchMac = /Macintosh/.test(ua) && (this.document.defaultView?.navigator.maxTouchPoints ?? 0) > 1;
    if (/iPhone|iPad|iPod/.test(ua) || touchMac) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return 'desktop';
  }
}
