import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BibleInstallService } from '../../core/services/bible-install.service';
import { OfflineService } from '../../core/services/offline.service';
import { SearchService } from '../../core/services/search.service';
import { formatBytes, StorageService } from '../../core/services/storage.service';
import { InstallProgress } from '../../shared/components/install-progress';
import { PageHeader } from '../../shared/components/page-header';
import { AppIcon } from '../../shared/components/icon';

type CheckState = 'ok' | 'pending' | 'na';

@Component({
  selector: 'app-offline-setup-page',
  imports: [RouterLink, PageHeader, InstallProgress, AppIcon],
  template: `
    @if (fullyReady()) {
      <section class="mb-6 rounded-3xl bg-gradient-to-br from-navy-700 to-navy-950 p-6 text-white sm:p-8" aria-labelledby="pronto">
        <app-icon name="circle-check" [size]="40" class="text-gold-300" />
        <h1 id="pronto" class="mt-3 font-display text-3xl font-semibold sm:text-4xl">Aplicativo pronto para uso offline!</h1>
        <p class="mt-2 max-w-prose text-white/85">
          A Bíblia completa está guardada neste dispositivo. Você pode ler mesmo sem internet.
        </p>
        <a routerLink="/biblia" class="btn mt-5 bg-gold-400 text-navy-950 hover:bg-gold-300">
          <app-icon name="book-open" [size]="18" />
          Começar a ler
        </a>
      </section>
    } @else {
      <app-page-header title="Uso offline" subtitle="Instalação da Bíblia no dispositivo para leitura sem internet." />
      <app-install-progress class="mb-6" />
    }

    <section class="card divide-y divide-line" aria-label="Status da instalação">
      <div class="flex items-start gap-3 p-4">
        <span class="mt-0.5" [attr.data-state]="bibleState()" data-testid="check-bible">
          @if (bibleState() === 'ok') {
            <app-icon name="circle-check" [size]="22" class="text-success" label="Concluído" />
          } @else {
            <app-icon name="cloud-download" [size]="22" class="text-muted" label="Pendente" />
          }
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">Dados bíblicos</p>
          @if (install.info(); as info) {
            <p class="text-sm text-muted" data-testid="bible-counts">
              {{ info.books }} livros · {{ info.chapters.toLocaleString('pt-BR') }} capítulos ·
              {{ info.verses.toLocaleString('pt-BR') }} versículos — verificados
            </p>
            <p class="text-xs text-muted">Versão dos dados: {{ info.dataVersion }} · {{ bytes(info.bytes) }}</p>
          } @else {
            <p class="text-sm text-muted">{{ statusLabel() }}</p>
          }
        </div>
      </div>

      <div class="flex items-start gap-3 p-4">
        <span class="mt-0.5" [attr.data-state]="shellState()" data-testid="check-shell">
          @if (shellState() === 'ok') {
            <app-icon name="circle-check" [size]="22" class="text-success" label="Concluído" />
          } @else {
            <app-icon name="cloud-download" [size]="22" class="text-muted" label="Pendente" />
          }
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">Aplicativo (Service Worker)</p>
          <p class="text-sm text-muted">{{ shellLabel() }}</p>
        </div>
      </div>

      <div class="flex items-start gap-3 p-4">
        <span class="mt-0.5" [attr.data-state]="searchState()" data-testid="check-search">
          @if (searchState() === 'ok') {
            <app-icon name="circle-check" [size]="22" class="text-success" label="Concluído" />
          } @else {
            <app-icon name="cloud-download" [size]="22" class="text-muted" label="Pendente" />
          }
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">Busca offline</p>
          <p class="text-sm text-muted">{{ searchLabel() }}</p>
        </div>
      </div>

      <div class="flex items-start gap-3 p-4">
        <span class="mt-0.5">
          @if (storage.persisted()) {
            <app-icon name="circle-check" [size]="22" class="text-success" label="Concedido" />
          } @else {
            <app-icon name="cloud-download" [size]="22" class="text-muted" label="Não concedido" />
          }
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">Armazenamento</p>
          <p class="text-sm text-muted">
            Em uso: {{ usage() }}.
            {{
              storage.persisted()
                ? 'Persistente: o navegador não apagará os dados automaticamente.'
                : 'Não persistente: em falta de espaço, o navegador pode apagar os dados (eles serão baixados de novo quando houver internet).'
            }}
          </p>
        </div>
      </div>
    </section>

    @if (install.ready()) {
      <div class="mt-6 flex flex-wrap gap-3">
        <button type="button" class="btn-secondary" (click)="refresh()">
          <app-icon name="refresh-cw" [size]="16" />
          Verificar novamente
        </button>
      </div>
    }
  `,
})
export class OfflineSetupPage {
  protected readonly install = inject(BibleInstallService);
  protected readonly offline = inject(OfflineService);
  protected readonly storage = inject(StorageService);
  private readonly shell = signal<{ cached: number; total: number } | null | undefined>(undefined);

  protected readonly bibleState = computed<CheckState>(() => (this.install.ready() ? 'ok' : 'pending'));
  protected readonly shellState = computed<CheckState>(() => {
    const s = this.shell();
    if (this.offline.serviceWorker() === 'disabled' || this.offline.serviceWorker() === 'unsupported') return 'na';
    return s && s.total > 0 && s.cached === s.total ? 'ok' : 'pending';
  });
  /** Pronto de verdade: Bíblia verificada E app shell em cache (ou SW indisponível neste ambiente). */
  protected readonly search = inject(SearchService);
  protected readonly searchState = computed<CheckState>(() => (this.search.ready() ? 'ok' : 'pending'));
  protected readonly searchLabel = computed(() => {
    const info = this.search.info();
    if (this.search.ready() && info) return `Índice pronto: ${info.terms.toLocaleString('pt-BR')} palavras.`;
    if (this.search.status() === 'building') return `Preparando o índice de busca… ${this.search.percent()}%`;
    if (this.search.status() === 'error') return 'Não foi possível preparar a busca. Recarregue o aplicativo.';
    return 'Será preparada assim que a Bíblia estiver instalada.';
  });
  /** Pronto offline só com a Bíblia verificada, o app em cache e o índice de busca construído. */
  protected readonly fullyReady = computed(
    () => this.bibleState() === 'ok' && this.shellState() !== 'pending' && this.searchState() === 'ok',
  );

  protected readonly statusLabel = computed(() => {
    switch (this.install.status()) {
      case 'checking':
        return 'Verificando…';
      case 'installing':
        return 'Baixando e verificando…';
      case 'error':
        return this.install.error()?.message ?? 'Falha na instalação.';
      default:
        return '';
    }
  });

  protected readonly shellLabel = computed(() => {
    const sw = this.offline.serviceWorker();
    if (sw === 'unsupported') return 'Este navegador não suporta Service Worker: o app precisa de internet para abrir.';
    if (sw === 'disabled') return 'Desativado no modo de desenvolvimento (ativo no build de produção).';
    const s = this.shell();
    if (s === undefined) return 'Verificando…';
    if (s === null) return 'Não foi possível verificar o cache.';
    return s.cached === s.total
      ? `Ativo — ${s.total} arquivos do aplicativo guardados para uso offline.`
      : `Guardando arquivos do aplicativo… ${s.cached} de ${s.total}.`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.watching?.abort());
    void this.refresh();
    // Reavalia quando o SW passa a controlar a página ou a instalação termina.
    effect(() => {
      this.offline.serviceWorker();
      this.install.ready();
      void this.refresh();
    });
  }

  protected bytes(n: number): string {
    return formatBytes(n);
  }

  protected usage(): string {
    const e = this.storage.estimate();
    return e ? formatBytes(e.usage) : '—';
  }

  /** Só a verificação mais recente continua acompanhando o download. */
  private watching: AbortController | null = null;

  protected async refresh(): Promise<void> {
    this.watching?.abort();
    const controller = (this.watching = new AbortController());
    await this.storage.refresh();
    // O Service Worker baixa os arquivos em segundo plano; numa conexão real
    // (≈7 MB no primeiro acesso, junto com a Bíblia) isso pode levar minutos.
    // Acompanha até terminar, enquanto a tela estiver aberta.
    const result = await this.offline.watchAppShell((p) => this.shell.set(p), controller.signal);
    if (controller.signal.aborted) return;
    this.shell.set(result);
    void this.storage.refresh();
  }
}
