import { Component, input } from '@angular/core';

import type { BibleVerseRecord } from '../../core/models/bible-verse.model';

/** Texto de uma passagem, versículo a versículo, com a numeração da tradução. */
@Component({
  selector: 'app-passage-text',
  template: `
    <div class="font-serif text-ink" lang="pt" data-testid="passage-text">
      @for (verse of verses(); track verse.vid) {
        <p class="py-0.5" [style.font-size]="'var(--reader-font-size)'" [style.line-height]="'var(--reader-line-height)'">
          <sup class="mr-1 select-none font-sans text-[0.65em] font-semibold text-accent-ink">{{ verse.verse }}</sup>{{ verse.text }}
        </p>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class PassageText {
  readonly verses = input.required<readonly BibleVerseRecord[]>();
}
