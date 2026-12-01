import { Component, input } from '@angular/core';

import type { ReadingStats } from '../../core/services/reading-history.service';
import { AppIcon } from './icon';

/** Indicadores de constância: dias seguidos, total de dias e passagens lidas. */
@Component({
  selector: 'app-reading-stats',
  imports: [AppIcon],
  template: `
    <div class="grid grid-cols-3 gap-2" data-testid="reading-stats">
      <div class="card flex flex-col items-center gap-1 p-3 text-center">
        <app-icon name="flame" [size]="22" [class]="stats().currentStreak > 0 ? 'text-accent-ink' : 'text-muted'" />
        <p class="flex flex-col items-center gap-1">
          <span class="text-3xl font-semibold leading-none tabular-nums text-ink" data-testid="stat-streak">{{ stats().currentStreak }}</span>
          <span class="text-xs text-muted">{{ stats().currentStreak === 1 ? 'dia seguido' : 'dias seguidos' }}</span>
        </p>
      </div>
      <div class="card flex flex-col items-center gap-1 p-3 text-center">
        <app-icon name="calendar-check" [size]="22" class="text-muted" />
        <p class="flex flex-col items-center gap-1">
          <span class="text-3xl font-semibold leading-none tabular-nums text-ink" data-testid="stat-days">{{ stats().totalDays }}</span>
          <span class="text-xs text-muted">{{ stats().totalDays === 1 ? 'dia com leitura' : 'dias com leitura' }}</span>
        </p>
      </div>
      <div class="card flex flex-col items-center gap-1 p-3 text-center">
        <app-icon name="book-open" [size]="22" class="text-muted" />
        <p class="flex flex-col items-center gap-1">
          <span class="text-3xl font-semibold leading-none tabular-nums text-ink" data-testid="stat-readings">{{ stats().totalReadings }}</span>
          <span class="text-xs text-muted">{{ stats().totalReadings === 1 ? 'passagem lida' : 'passagens lidas' }}</span>
        </p>
      </div>
    </div>
    @if (showToday()) {
      <p class="mt-2 text-sm text-muted" role="status">
        @if (stats().readToday) {
          Você já leu hoje. Continue assim!
        } @else if (stats().currentStreak > 0) {
          Leia hoje para manter sua sequência de {{ stats().currentStreak }} {{ stats().currentStreak === 1 ? 'dia' : 'dias' }}.
        } @else {
          Comece hoje uma nova sequência de leitura.
        }
      </p>
    }
  `,
  host: { class: 'block' },
})
export class ReadingStatsCard {
  readonly stats = input.required<ReadingStats>();
  readonly showToday = input(true);
}
