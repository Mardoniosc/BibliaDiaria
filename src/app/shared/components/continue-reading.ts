import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BibleReaderService } from '../../core/services/bible-reader.service';
import { formatRef } from '../../core/utils/passage-format';
import { AppIcon } from './icon';

/** Atalho "Continuar leitura" para o último ponto lido (oculto se não houver). */
@Component({
  selector: 'app-continue-reading',
  imports: [RouterLink, AppIcon],
  template: `
    @if (position(); as pos) {
      <a
        [routerLink]="['/biblia', pos.bookId, pos.chapter]"
        class="card flex items-center gap-4 p-4 transition-colors hover:bg-surface-2"
        data-testid="continue-reading"
      >
        <span class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
          <app-icon name="bookmark" [size]="20" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">Continuar leitura</span>
          <span class="block truncate font-semibold text-ink">{{ label() }}</span>
        </span>
        <app-icon name="chevron-right" [size]="20" class="text-muted" />
      </a>
    }
  `,
  host: { class: 'block' },
})
export class ContinueReading {
  private readonly reader = inject(BibleReaderService);
  protected readonly position = this.reader.lastPosition;
  protected readonly label = computed(() => {
    const p = this.position();
    return p ? formatRef({ bookId: p.bookId, chapter: p.chapter, verseStart: p.verse > 1 ? p.verse : undefined }) : '';
  });
}
