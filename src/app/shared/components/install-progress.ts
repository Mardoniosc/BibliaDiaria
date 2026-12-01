import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { getCatalogBook } from '../../core/data/book-catalog';
import { BibleInstallService } from '../../core/services/bible-install.service';
import { AppIcon } from './icon';

/**
 * Cartão de progresso da instalação da Bíblia. Usado no início, no leitor e
 * como faixa compacta no layout (`compact`).
 */
@Component({
  selector: 'app-install-progress',
  imports: [RouterLink, AppIcon],
  template: `
    @if (install.status() === 'error') {
      <div class="flex flex-wrap items-center gap-3" role="alert" [class]="compact() ? 'px-4 py-2 text-sm' : 'card p-4'">
        <app-icon name="triangle-exclamation-point" [size]="20" class="shrink-0 text-danger" />
        <p class="min-w-0 flex-1 text-ink">{{ install.error()?.message }}</p>
        <button type="button" class="btn-secondary min-h-9" (click)="install.install()">
          <app-icon name="refresh-cw" [size]="16" />
          Tentar novamente
        </button>
      </div>
    } @else if (install.status() === 'installing') {
      <div [class]="compact() ? 'px-4 py-2' : 'card p-4'" role="status" aria-live="polite">
        <div class="flex items-center gap-3">
          <app-icon name="cloud-download" [size]="compact() ? 18 : 22" class="shrink-0 text-accent-ink" />
          <p class="min-w-0 flex-1 text-sm text-ink">
            <span class="font-semibold">Preparando a Bíblia para uso offline…</span>
            <span class="text-muted"> {{ install.percent() }}%{{ currentLabel() }}</span>
          </p>
          @if (compact()) {
            <a routerLink="/offline" class="text-sm font-semibold text-accent-ink underline-offset-2 hover:underline">Detalhes</a>
          }
        </div>
        <div
          class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label="Progresso da instalação da Bíblia"
          [attr.aria-valuenow]="install.percent()"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div class="h-full rounded-full bg-accent transition-[width] duration-300" [style.width.%]="install.percent()"></div>
        </div>
      </div>
    }
  `,
  host: { class: 'block' },
})
export class InstallProgress {
  protected readonly install = inject(BibleInstallService);
  readonly compact = input(false);

  protected readonly currentLabel = computed(() => {
    const p = this.install.progress();
    if (!p) return '';
    if (p.phase === 'verify') return ' — verificando integridade';
    if (p.phase === 'manifest') return ' — conectando';
    const book = p.currentBookId ? getCatalogBook(p.currentBookId) : undefined;
    return book ? ` — ${p.booksDone} de ${p.booksTotal} livros (${book.name})` : ` — ${p.booksDone} de ${p.booksTotal} livros`;
  });
}
