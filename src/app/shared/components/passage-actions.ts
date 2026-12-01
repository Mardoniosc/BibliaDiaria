import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { BibleVerseRecord } from '../../core/models/bible-verse.model';
import type { PassageRef } from '../../core/models/passage-ref.model';
import { FavoritesService } from '../../core/services/favorites.service';
import { SharingService } from '../../core/services/sharing.service';
import { formatVerseRange, passageShareText, refToSlug } from '../../core/utils/passage-format';
import { AppIcon } from './icon';

/**
 * Ações de uma passagem: abrir no leitor, criar imagem, favoritar, copiar e
 * compartilhar o texto com a referência. Ações extras podem ser projetadas no
 * início (ng-content).
 */
@Component({
  selector: 'app-passage-actions',
  imports: [RouterLink, AppIcon],
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <ng-content />
      <a
        [routerLink]="['/biblia', passage().bookId, passage().chapter]"
        [queryParams]="readerParams()"
        class="btn-secondary"
        data-testid="open-in-reader"
      >
        <app-icon name="book-open" [size]="18" />
        Ler no capítulo
      </a>
      <a [routerLink]="'/imagem'" [queryParams]="imageParams()" class="btn-secondary" data-testid="create-image">
        <app-icon name="image" [size]="18" />
        Criar imagem
      </a>
      <button
        type="button"
        class="btn-ghost"
        [attr.aria-pressed]="favorite()"
        (click)="toggleFavorite()"
        data-testid="toggle-favorite"
      >
        <app-icon name="heart" [size]="18" [class]="favorite() ? 'text-danger [&_svg]:fill-current' : ''" />
        {{ favorite() ? 'Favoritado' : 'Favoritar' }}
      </button>
      <button type="button" class="btn-ghost" (click)="copy()">
        <app-icon name="copy" [size]="18" />
        Copiar
      </button>
      <button type="button" class="btn-ghost" (click)="share()">
        <app-icon name="share-2" [size]="18" />
        Compartilhar
      </button>
    </div>
    <p class="mt-2 min-h-5 text-sm text-muted" aria-live="polite" data-testid="passage-feedback">{{ feedback() }}</p>
  `,
  host: { class: 'block' },
})
export class PassageActions {
  private readonly sharing = inject(SharingService);
  private readonly favorites = inject(FavoritesService);

  readonly passage = input.required<PassageRef>();
  readonly verses = input.required<readonly BibleVerseRecord[]>();
  /** Origem registrada no histórico quando a leitura continua no leitor. */
  readonly origin = input<'diaria' | 'aleatoria'>();

  protected readonly feedback = signal('');

  protected readonly readerParams = computed(() => {
    const ref = this.passage();
    return {
      v: ref.verseStart === undefined ? null : formatVerseRange(ref.verseStart, ref.verseEnd ?? ref.verseStart),
      origem: this.origin() ?? null,
    };
  });

  protected readonly imageParams = computed(() => ({ p: refToSlug(this.passage()), origem: this.origin() ?? null }));

  private readonly favoriteState = resource({
    params: () => ({ ref: this.passage(), verses: this.verses(), v: this.favorites.changes() }),
    loader: ({ params }) => this.favorites.isFavorite(params.ref, params.verses),
  });
  protected readonly favorite = computed(() => this.favoriteState.value() === true);

  protected async toggleFavorite(): Promise<void> {
    const added = await this.favorites.toggle(this.passage(), this.verses());
    this.flash(added ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
  }

  private text(): string {
    return passageShareText(this.passage(), this.verses());
  }

  protected async copy(): Promise<void> {
    const ok = await this.sharing.copyText(this.text());
    this.flash(ok ? 'Texto copiado!' : 'Não foi possível copiar.');
  }

  protected async share(): Promise<void> {
    const outcome = await this.sharing.shareText(this.text());
    if (outcome === 'copied') this.flash('Compartilhamento indisponível: texto copiado.');
    else if (outcome === 'failed') this.flash('Não foi possível compartilhar.');
  }

  private flash(message: string): void {
    this.feedback.set(message);
    setTimeout(() => this.feedback() === message && this.feedback.set(''), 3000);
  }
}
