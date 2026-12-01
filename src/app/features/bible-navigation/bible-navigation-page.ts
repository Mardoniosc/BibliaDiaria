import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import {
  BOOK_CATALOG,
  BOOK_GROUP_LABELS,
  type CatalogBook,
  normalizeForMatch,
  TESTAMENT_LABELS,
} from '../../core/data/book-catalog';
import type { BookGroup, Testament } from '../../core/models/bible-book.model';
import { ContinueReading } from '../../shared/components/continue-reading';
import { PageHeader } from '../../shared/components/page-header';
import { AppIcon } from '../../shared/components/icon';

interface BookSection {
  readonly group: BookGroup;
  readonly label: string;
  readonly books: readonly CatalogBook[];
}

function matches(book: CatalogBook, query: string): boolean {
  if (!query) return true;
  return (
    normalizeForMatch(book.name).includes(query) ||
    normalizeForMatch(book.fullName).includes(query) ||
    book.aliases.some((a) => a.startsWith(query))
  );
}

@Component({
  selector: 'app-bible-navigation-page',
  imports: [RouterLink, PageHeader, ContinueReading, AppIcon],
  template: `
    <app-page-header title="Bíblia" subtitle="Escolha o testamento, o livro e o capítulo." />

    <app-continue-reading class="mb-5" />

    <div class="relative mb-4">
      <app-icon name="search" [size]="18" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <label for="busca-livro" class="sr-only">Buscar livro</label>
      <input
        id="busca-livro"
        type="search"
        autocomplete="off"
        placeholder="Buscar livro (ex.: Salmos, Jo, Rm)"
        class="h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-10 text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
      />
      @if (query()) {
        <button type="button" class="icon-btn absolute right-0.5 top-1/2 -translate-y-1/2" aria-label="Limpar busca" (click)="query.set('')">
          <app-icon name="x" [size]="18" />
        </button>
      }
    </div>

    @if (!normalizedQuery()) {
      <div role="tablist" aria-label="Testamento" class="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        @for (t of testaments; track t) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="testament() === t"
            [attr.aria-controls]="'livros-' + t"
            [id]="'aba-' + t"
            class="min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors"
            [class]="testament() === t ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
            (click)="selectTestament(t)"
          >
            {{ testamentLabels[t] }}
          </button>
        }
      </div>
    }

    <div
      [id]="'livros-' + testament()"
      [attr.role]="normalizedQuery() ? null : 'tabpanel'"
      [attr.aria-labelledby]="normalizedQuery() ? null : 'aba-' + testament()"
    >
      @for (section of sections(); track section.group) {
        <section class="mb-6" [attr.aria-labelledby]="'grupo-' + section.group">
          <h2 [id]="'grupo-' + section.group" class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            {{ section.label }}
          </h2>
          <ul class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            @for (book of section.books; track book.id) {
              <li>
                <a
                  [routerLink]="['/biblia', book.id]"
                  class="card flex h-full min-h-16 flex-col justify-center px-3 py-2 transition-colors hover:border-accent hover:bg-surface-2"
                >
                  <span class="font-semibold leading-tight text-ink">{{ book.name }}</span>
                  <span class="text-xs text-muted">{{ book.chapterCount }} {{ book.chapterCount === 1 ? 'capítulo' : 'capítulos' }}</span>
                </a>
              </li>
            }
          </ul>
        </section>
      } @empty {
        <p class="card p-4 text-muted" role="status">Nenhum livro encontrado para "{{ query() }}".</p>
      }
    </div>
  `,
})
export class BibleNavigationPage {
  private readonly router = inject(Router);

  /** Query param ?t=AT|NT (mantém a aba ao voltar). */
  readonly t = input<string>();

  protected readonly testaments: readonly Testament[] = ['AT', 'NT'];
  protected readonly testamentLabels = TESTAMENT_LABELS;
  protected readonly query = signal('');
  protected readonly normalizedQuery = computed(() => normalizeForMatch(this.query()));
  protected readonly testament = computed<Testament>(() => (this.t() === 'NT' ? 'NT' : 'AT'));

  protected readonly sections = computed<BookSection[]>(() => {
    const q = this.normalizedQuery();
    const books = BOOK_CATALOG.filter((b) => (q ? matches(b, q) : b.testament === this.testament()));
    const groups = new Map<BookGroup, CatalogBook[]>();
    for (const b of books) groups.set(b.group, [...(groups.get(b.group) ?? []), b]);
    return [...groups].map(([group, list]) => ({ group, label: BOOK_GROUP_LABELS[group], books: list }));
  });

  protected selectTestament(t: Testament): void {
    void this.router.navigate([], { queryParams: { t }, replaceUrl: true });
  }
}
