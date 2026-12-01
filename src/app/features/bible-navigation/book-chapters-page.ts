import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { getCatalogBook, TESTAMENT_LABELS } from '../../core/data/book-catalog';
import { AppIcon } from '../../shared/components/icon';

/** Passo 3 da navegação: escolher o capítulo (ou ir para a escolha de versículos). */
@Component({
  selector: 'app-book-chapters-page',
  imports: [RouterLink, AppIcon],
  template: `
    @if (book(); as b) {
      <a [routerLink]="['/biblia']" [queryParams]="{ t: b.testament }" class="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <app-icon name="arrow-left" [size]="16" />
        {{ testamentLabels[b.testament] }}
      </a>
      <header class="mb-5">
        <h1 class="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">{{ b.fullName }}</h1>
        <p class="text-muted">{{ b.chapterCount }} {{ b.chapterCount === 1 ? 'capítulo' : 'capítulos' }}</p>
      </header>

      <div role="radiogroup" aria-label="Ao escolher um capítulo" class="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="!pickVerses()"
          class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors"
          [class]="!pickVerses() ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
          (click)="setMode(false)"
        >
          Ler capítulo
        </button>
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="pickVerses()"
          class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors"
          [class]="pickVerses() ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
          (click)="setMode(true)"
        >
          Escolher versículos
        </button>
      </div>

      <nav aria-label="Capítulos">
        <ul class="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10">
          @for (c of chapters(); track c) {
            <li>
              <a
                [routerLink]="pickVerses() ? ['/biblia', b.id, c, 'versiculos'] : ['/biblia', b.id, c]"
                class="card flex aspect-square min-h-11 items-center justify-center text-base font-semibold text-ink transition-colors hover:border-accent hover:bg-surface-2"
                [attr.aria-label]="b.name + ' capítulo ' + c"
                >{{ c }}</a
              >
            </li>
          }
        </ul>
      </nav>
    } @else {
      <h1 class="font-display text-3xl font-semibold text-ink">Livro não encontrado</h1>
      <a routerLink="/biblia" class="btn-primary mt-4">Ver todos os livros</a>
    }
  `,
})
export class BookChaptersPage {
  private readonly router = inject(Router);
  readonly bookId = input.required<string>();
  /** ?modo=versiculos */
  readonly modo = input<string>();

  protected readonly testamentLabels = TESTAMENT_LABELS;
  protected readonly book = computed(() => getCatalogBook(this.bookId()));
  protected readonly pickVerses = computed(() => this.modo() === 'versiculos');
  protected readonly chapters = computed(() => Array.from({ length: this.book()?.chapterCount ?? 0 }, (_, i) => i + 1));

  protected setMode(verses: boolean): void {
    void this.router.navigate([], { queryParams: { modo: verses ? 'versiculos' : null }, replaceUrl: true });
  }
}
