import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import type { FavoriteRecord } from '../../core/models/favorite.model';
import { FavoritesService } from '../../core/services/favorites.service';
import { SharingService } from '../../core/services/sharing.service';
import { dateKeyToLongPtBr, localDateKey } from '../../core/utils/date-local';
import { formatRef, formatVerseRange, refToSlug } from '../../core/utils/passage-format';
import { AppIcon } from '../../shared/components/icon';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-favorites-page',
  imports: [PageHeader, RouterLink, AppIcon],
  template: `
    <app-page-header title="Favoritos" subtitle="As passagens que você guardou." />

    @if (total() > 0 || query()) {
      <div class="mb-4">
        <label for="fav-search" class="mb-1 block text-sm font-medium text-ink">Pesquisar nos favoritos</label>
        <input
          id="fav-search"
          type="search"
          class="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink placeholder:text-muted"
          placeholder="Palavra ou referência (ex.: paz, João)"
          [value]="query()"
          (input)="setQuery($any($event.target).value)"
          autocomplete="off"
        />
      </div>
    }

    @if (removed(); as r) {
      <div class="card mb-4 flex items-center gap-3 p-3 pl-4" role="status" data-testid="undo-bar">
        <p class="flex-1 text-sm text-ink">{{ label(r) }} removido dos favoritos.</p>
        <button type="button" class="btn-secondary min-h-9 px-3" (click)="undo()">Desfazer</button>
      </div>
    }

    @if (list.value(); as items) {
      @if (items.length === 0) {
        @if (query()) {
          <p class="card p-5 text-center text-muted" role="status">Nenhum favorito encontrado para “{{ query() }}”.</p>
        } @else {
          <div class="card p-6 text-center">
            <p class="font-semibold text-ink">Você ainda não tem favoritos.</p>
            <p class="mt-1 text-sm text-muted">
              No leitor, toque nos versículos e use o coração. Na leitura do dia e no sorteio, use “Favoritar”.
            </p>
            <a routerLink="/biblia" class="btn-primary mt-4"><app-icon name="book-open" [size]="18" /> Abrir a Bíblia</a>
          </div>
        }
      } @else {
        <p class="mb-2 text-sm text-muted" role="status" data-testid="favorites-count">
          {{ items.length }} {{ items.length === 1 ? 'passagem' : 'passagens' }}
        </p>
        <ul class="space-y-3">
          @for (f of items; track f.id) {
            <li class="card p-4" data-testid="favorite-item">
              <div class="flex items-start justify-between gap-2">
                <a
                  [routerLink]="['/biblia', f.bookId, f.chapter]"
                  [queryParams]="{ v: range(f) }"
                  class="font-display text-xl font-semibold text-ink underline-offset-4 hover:underline"
                  >{{ label(f) }}</a
                >
                <span class="shrink-0 text-xs text-muted">{{ savedAt(f) }}</span>
              </div>
              <p class="mt-2 line-clamp-5 font-serif text-ink">{{ f.text }}</p>
              <div class="mt-3 flex flex-wrap gap-1">
                <a routerLink="/imagem" [queryParams]="{ p: slug(f) }" class="btn-ghost min-h-9 px-3 text-sm">
                  <app-icon name="image" [size]="16" /> Criar imagem
                </a>
                <button type="button" class="btn-ghost min-h-9 px-3 text-sm" (click)="share(f)">
                  <app-icon name="share-2" [size]="16" /> Compartilhar
                </button>
                <button
                  type="button"
                  class="btn-ghost min-h-9 px-3 text-sm text-danger"
                  (click)="remove(f)"
                  [attr.aria-label]="'Remover ' + label(f) + ' dos favoritos'"
                >
                  <app-icon name="x" [size]="16" /> Remover
                </button>
              </div>
            </li>
          }
        </ul>
      }
      <p class="mt-3 min-h-5 text-sm text-muted" aria-live="polite">{{ feedback() }}</p>
    }
  `,
})
export class FavoritesPage {
  private readonly favorites = inject(FavoritesService);
  private readonly sharing = inject(SharingService);
  private readonly router = inject(Router);

  /** ?q= (pesquisa nos favoritos) */
  readonly q = input<string>();

  private readonly typed = signal<string | null>(null);
  protected readonly query = computed(() => this.typed() ?? this.q() ?? '');
  protected readonly removed = signal<FavoriteRecord | null>(null);
  protected readonly feedback = signal('');
  private undoTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly list = resource({
    params: () => ({ q: this.query(), v: this.favorites.changes() }),
    loader: ({ params }) => (params.q.trim() ? this.favorites.search(params.q) : this.favorites.list()),
  });
  private readonly all = resource({
    params: () => ({ v: this.favorites.changes() }),
    loader: () => this.favorites.list(1),
  });
  protected readonly total = computed(() => this.all.value()?.length ?? 0);

  protected setQuery(value: string): void {
    this.typed.set(value);
    void this.router.navigate([], { queryParams: { q: value || null }, replaceUrl: true });
  }

  protected label(f: FavoriteRecord): string {
    return formatRef(f);
  }

  protected range(f: FavoriteRecord): string {
    return formatVerseRange(f.verseStart, f.verseEnd);
  }

  protected slug(f: FavoriteRecord): string {
    return refToSlug(f);
  }

  protected savedAt(f: FavoriteRecord): string {
    return dateKeyToLongPtBr(localDateKey(new Date(f.createdAt)));
  }

  protected async share(f: FavoriteRecord): Promise<void> {
    const text = `"${f.text}"\n— ${formatRef(f)} (Bíblia Católica, trad. Pe. Matos Soares)`;
    const outcome = await this.sharing.shareText(text);
    this.feedback.set(outcome === 'copied' ? 'Compartilhamento indisponível: texto copiado.' : outcome === 'failed' ? 'Não foi possível compartilhar.' : '');
  }

  protected async remove(f: FavoriteRecord): Promise<void> {
    await this.favorites.remove(f.id);
    this.removed.set(f);
    if (this.undoTimer) clearTimeout(this.undoTimer);
    this.undoTimer = setTimeout(() => this.removed.set(null), 8000);
  }

  protected async undo(): Promise<void> {
    const f = this.removed();
    if (!f) return;
    await this.favorites.restore(f);
    this.removed.set(null);
  }
}
