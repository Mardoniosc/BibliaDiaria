import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BibleDataService } from '../../core/services/bible-data.service';
import { BibleInstallService } from '../../core/services/bible-install.service';
import { formatRef, formatVerseRange } from '../../core/utils/passage-format';
import { InstallProgress } from '../../shared/components/install-progress';
import { AppIcon } from '../../shared/components/icon';

/** Passos 4 e 5 da navegação: versículo inicial e (opcional) final. */
@Component({
  selector: 'app-verse-picker-page',
  imports: [RouterLink, InstallProgress, AppIcon],
  template: `
    @if (book(); as b) {
      <a [routerLink]="['/biblia', b.id]" [queryParams]="{ modo: 'versiculos' }" class="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <app-icon name="arrow-left" [size]="16" />
        {{ b.name }}
      </a>
      <header class="mb-4">
        <h1 class="font-display text-3xl font-semibold text-ink">{{ b.name }} {{ chapterNumber() }}</h1>
        <p class="text-muted" aria-live="polite" data-testid="picker-hint">{{ hint() }}</p>
      </header>

      @if (!install.ready()) {
        <app-install-progress class="mb-4" />
        <p class="text-sm text-muted">Os versículos aparecem assim que a Bíblia estiver instalada no dispositivo.</p>
      } @else if (numbers.value(); as nums) {
        <ul class="mb-28 grid grid-cols-6 gap-2 sm:grid-cols-10" aria-label="Versículos">
          @for (n of nums; track n) {
            <li>
              <button
                type="button"
                class="flex aspect-square w-full min-h-11 items-center justify-center rounded-xl border text-base font-semibold transition-colors"
                [class]="stateClass(n)"
                [attr.aria-pressed]="isSelected(n)"
                [attr.aria-label]="'Versículo ' + n"
                (click)="pick(n)"
              >
                {{ n }}
              </button>
            </li>
          }
        </ul>

        <div class="fixed inset-x-0 bottom-20 z-30 px-4 lg:bottom-6 lg:left-64">
          <div class="card mx-auto flex max-w-xl flex-wrap items-center gap-2 p-3 shadow-lg">
            <a [routerLink]="['/biblia', b.id, chapterNumber()]" class="btn-secondary flex-1">Capítulo inteiro</a>
            <a
              [routerLink]="['/biblia', b.id, chapterNumber()]"
              [queryParams]="{ v: rangeParam() }"
              class="btn-primary flex-1"
              [class.pointer-events-none]="start() === null"
              [class.opacity-50]="start() === null"
              [attr.aria-disabled]="start() === null"
              [attr.tabindex]="start() === null ? -1 : null"
              data-testid="read-selection"
            >
              <app-icon name="book-open" [size]="18" />
              {{ start() === null ? 'Ler seleção' : 'Ler ' + selectionLabel() }}
            </a>
          </div>
        </div>
      } @else if (numbers.isLoading()) {
        <p class="text-muted">Carregando…</p>
      } @else {
        <p class="text-muted">Capítulo não encontrado.</p>
      }
    } @else {
      <h1 class="font-display text-3xl font-semibold text-ink">Livro não encontrado</h1>
    }
  `,
})
export class VersePickerPage {
  private readonly data = inject(BibleDataService);
  protected readonly install = inject(BibleInstallService);

  readonly bookId = input.required<string>();
  readonly chapter = input.required<string>();

  protected readonly book = computed(() => this.data.getBook(this.bookId()));
  protected readonly chapterNumber = computed(() => Number(this.chapter()));
  protected readonly start = signal<number | null>(null);
  protected readonly end = signal<number | null>(null);

  protected readonly numbers = resource({
    params: () => ({ bookId: this.bookId(), chapter: this.chapterNumber(), ready: this.install.ready() }),
    loader: ({ params }) => (params.ready ? this.data.getVerseNumbers(params.bookId, params.chapter) : Promise.resolve(null)),
  });

  protected readonly rangeParam = computed(() => {
    const s = this.start();
    return s === null ? null : formatVerseRange(s, this.end() ?? s);
  });

  protected readonly selectionLabel = computed(() => {
    const s = this.start();
    if (s === null) return '';
    const e = this.end() ?? s;
    return formatRef({ bookId: this.bookId(), chapter: this.chapterNumber(), verseStart: s, verseEnd: e });
  });

  protected readonly hint = computed(() => {
    if (this.start() === null) return 'Toque no versículo inicial.';
    if (this.end() === null) return `Início: v. ${this.start()}. Toque no versículo final (opcional).`;
    return `Seleção: ${this.selectionLabel()}. Toque em outro versículo para recomeçar.`;
  });

  protected isSelected(n: number): boolean {
    const s = this.start();
    if (s === null) return false;
    return n >= s && n <= (this.end() ?? s);
  }

  protected stateClass(n: number): string {
    if (n === this.start() || n === this.end()) return 'border-brand bg-brand text-brand-ink';
    if (this.isSelected(n)) return 'border-accent bg-accent/20 text-ink';
    return 'border-line bg-surface text-ink hover:border-accent';
  }

  protected pick(n: number): void {
    const s = this.start();
    if (s === null || this.end() !== null) {
      this.start.set(n);
      this.end.set(null);
    } else if (n === s) {
      this.start.set(null);
    } else {
      this.start.set(Math.min(s, n));
      this.end.set(Math.max(s, n));
    }
  }
}
