import { Component, computed, effect, inject, input, resource, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { BibleInstallService } from '../../core/services/bible-install.service';
import {
  SearchService,
  type TestamentFilter,
  type TextSearchHit,
} from '../../core/services/search.service';
import { AppIcon } from '../../shared/components/icon';
import { InstallProgress } from '../../shared/components/install-progress';
import { PageHeader } from '../../shared/components/page-header';

const PAGE = 30;
const EXAMPLES = ['amor', 'fé', 'esperança', 'João 3:16', 'Salmos 23', '"luz do mundo"'];

@Component({
  selector: 'app-search-page',
  imports: [PageHeader, RouterLink, AppIcon, InstallProgress],
  template: `
    <app-page-header title="Buscar" subtitle="Palavras, expressões ou referências — sem internet." />

    <form role="search" class="mb-4" (submit)="$event.preventDefault(); commit()">
      <label for="search-input" class="mb-1 block text-sm font-medium text-ink">Buscar na Bíblia</label>
      <div class="flex gap-2">
        <input
          id="search-input"
          type="search"
          class="min-h-12 w-full flex-1 rounded-xl border border-line bg-surface px-3 text-lg text-ink placeholder:text-muted"
          placeholder='Ex.: amor, "luz do mundo", João 3:16'
          [value]="text()"
          (input)="onInput($any($event.target).value)"
          autocomplete="off"
          enterkeyhint="search"
          aria-describedby="search-help"
        />
        <button type="submit" class="btn-primary min-h-12" aria-label="Buscar"><app-icon name="search" [size]="20" /></button>
      </div>
      <p id="search-help" class="mt-1 text-xs text-muted">Use aspas para uma expressão exata. Acentos e maiúsculas não importam.</p>
      <fieldset class="mt-3 flex flex-wrap items-center gap-2">
        <legend class="sr-only">Testamento</legend>
        @for (t of testaments; track t.id) {
          <label
            class="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 text-sm text-ink has-[:checked]:border-accent has-[:checked]:bg-accent/15 has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          >
            <input type="radio" name="testament" class="sr-only" [checked]="testament() === t.id" (change)="setTestament(t.id)" />
            {{ t.label }}
          </label>
        }
      </fieldset>
    </form>

    @if (!install.ready()) {
      <app-install-progress class="mb-4" />
      <p class="text-muted">A busca fica disponível assim que a Bíblia estiver instalada no dispositivo.</p>
    } @else if (!search.ready()) {
      <p class="card p-4 text-muted" role="status" data-testid="search-indexing">
        Preparando a busca offline… {{ search.percent() }}%
      </p>
    } @else if (!query()) {
      <section aria-labelledby="exemplos">
        <h2 id="exemplos" class="mb-2 text-sm font-semibold text-ink">Experimente</h2>
        <div class="flex flex-wrap gap-2">
          @for (e of examples; track e) {
            <a [routerLink]="[]" [queryParams]="{ q: e }" class="btn-secondary min-h-10 px-3 text-sm">{{ e }}</a>
          }
        </div>
      </section>
    } @else {
      @if (references.value()?.length) {
        <section aria-labelledby="refs" class="mb-6">
          <h2 id="refs" class="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-muted">Referências</h2>
          <ul class="space-y-2" data-testid="reference-results">
            @for (r of references.value(); track r.label + (r.note ?? '')) {
              <li>
                <a [routerLink]="r.link" [queryParams]="r.queryParams" class="card block p-4 transition-colors hover:bg-surface-2">
                  <span class="block font-display text-xl font-semibold text-ink">{{ r.label }}</span>
                  @if (r.note) {
                    <span class="block text-sm font-medium text-accent-ink">{{ r.note }}</span>
                  }
                  @if (r.preview) {
                    <span class="mt-1 block font-serif text-muted">{{ r.preview }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </section>
      }

      @if (!(references.value()?.length && results.value()?.total === 0)) {
      <section aria-labelledby="versiculos">
        <h2 id="versiculos" class="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-muted">Versículos</h2>
        @if (results.value(); as res) {
          <p class="mb-3 text-sm text-ink" role="status" data-testid="search-count">
            @if (res.tooCommon) {
              Palavras muito comuns. Inclua uma palavra mais específica.
            } @else if (res.total === 0) {
              Nenhum versículo encontrado para “{{ query() }}”.
            } @else {
              {{ res.total.toLocaleString('pt-BR') }} {{ res.total === 1 ? 'versículo encontrado' : 'versículos encontrados' }}
            }
          </p>
          <ol class="space-y-2" data-testid="text-results">
            @for (hit of hits(); track hit.verse.vid) {
              <li>
                <a
                  [routerLink]="['/biblia', hit.verse.bookId, hit.verse.chapter]"
                  [queryParams]="{ v: hit.verse.verse }"
                  class="card block p-4 transition-colors hover:bg-surface-2"
                >
                  <span class="block text-sm font-semibold text-accent-ink">{{ hit.label }}</span>
                  <span class="mt-1 block font-serif text-ink">
                    @for (seg of hit.segments; track $index) {
                      @if (seg.hit) {
                        <mark class="rounded bg-accent/30 px-0.5 text-ink">{{ seg.text }}</mark>
                      } @else {
                        {{ seg.text }}
                      }
                    }
                  </span>
                </a>
              </li>
            }
          </ol>
          @if (hits().length < res.total) {
            <button type="button" class="btn-secondary mt-4 w-full" (click)="more()" [disabled]="loadingMore()" data-testid="load-more">
              Mostrar mais ({{ (res.total - hits().length).toLocaleString('pt-BR') }} restantes)
            </button>
          }
        } @else if (results.isLoading()) {
          <p class="text-muted" role="status">Buscando…</p>
        }
      </section>
      }
    }
  `,
})
export class SearchPage {
  protected readonly install = inject(BibleInstallService);
  protected readonly search = inject(SearchService);
  private readonly router = inject(Router);

  /** ?q= consulta; ?t=AT|NT filtro de testamento */
  readonly q = input<string>();
  readonly t = input<string>();

  protected readonly examples = EXAMPLES;
  protected readonly testaments: readonly { id: TestamentFilter; label: string }[] = [
    { id: 'all', label: 'Toda a Bíblia' },
    { id: 'AT', label: 'Antigo Testamento' },
    { id: 'NT', label: 'Novo Testamento' },
  ];

  /** Texto no campo (pode estar à frente da URL durante a digitação). */
  protected readonly text = signal('');
  protected readonly query = computed(() => (this.q() ?? '').trim());
  protected readonly testament = computed<TestamentFilter>(() => (this.t() === 'AT' || this.t() === 'NT' ? this.t() : 'all') as TestamentFilter);
  private readonly extra = signal<TextSearchHit[]>([]);
  protected readonly loadingMore = signal(false);
  private debounce: ReturnType<typeof setTimeout> | null = null;

  protected readonly references = resource({
    params: () => ({ q: this.query(), ready: this.install.ready() }),
    loader: ({ params }) => (params.ready && params.q ? this.search.searchReferences(params.q) : Promise.resolve([])),
  });

  protected readonly results = resource({
    params: () => ({ q: this.query(), t: this.testament(), ready: this.search.ready() }),
    loader: ({ params }) =>
      params.ready && params.q ? this.search.searchText(params.q, { testament: params.t, limit: PAGE }) : Promise.resolve(null),
  });

  protected readonly hits = computed(() => [...(this.results.value()?.hits ?? []), ...this.extra()]);

  constructor() {
    // Mantém o campo sincronizado com a URL (exemplos, voltar/avançar).
    effect(() => {
      const q = this.q() ?? '';
      this.t();
      untracked(() => {
        this.extra.set([]);
        if (q.trim() !== this.text().trim()) this.text.set(q);
      });
    });
  }

  protected onInput(value: string): void {
    this.text.set(value);
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.commit(), 300);
  }

  protected commit(): void {
    if (this.debounce) clearTimeout(this.debounce);
    const q = this.text().trim();
    if (q === this.query()) return;
    void this.router.navigate([], { queryParams: { q: q || null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected setTestament(t: TestamentFilter): void {
    void this.router.navigate([], { queryParams: { t: t === 'all' ? null : t }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected async more(): Promise<void> {
    this.loadingMore.set(true);
    try {
      const next = await this.search.searchText(this.query(), { testament: this.testament(), offset: this.hits().length, limit: PAGE });
      this.extra.update((list) => [...list, ...next.hits]);
    } finally {
      this.loadingMore.set(false);
    }
  }
}
