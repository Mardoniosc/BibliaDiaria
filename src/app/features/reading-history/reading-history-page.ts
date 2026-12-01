import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ReadingHistoryRecord } from '../../core/models/reading.model';
import {
  EMPTY_STATS,
  READING_TYPE_LABELS,
  ReadingHistoryService,
} from '../../core/services/reading-history.service';
import { addDays, dateKeyToLongPtBr, timePtBr } from '../../core/utils/date-local';
import { formatRef, formatVerseRange } from '../../core/utils/passage-format';
import { ContinueReading } from '../../shared/components/continue-reading';
import { AppIcon } from '../../shared/components/icon';
import { PageHeader } from '../../shared/components/page-header';
import { ReadingStatsCard } from '../../shared/components/reading-stats';

interface DayGroup {
  readonly date: string;
  readonly label: string;
  readonly items: readonly ReadingHistoryRecord[];
}

@Component({
  selector: 'app-reading-history-page',
  imports: [PageHeader, RouterLink, ContinueReading, ReadingStatsCard, AppIcon],
  template: `
    <app-page-header title="Histórico" subtitle="Suas leituras e sua constância." />

    <app-reading-stats class="mb-4" [stats]="stats.value() ?? empty" />
    <app-continue-reading class="mb-6" />

    <section aria-labelledby="leituras">
      <h2 id="leituras" class="mb-3 font-display text-2xl font-semibold text-ink">Leituras</h2>
      @if (groups().length === 0) {
        @if (!records.isLoading()) {
          <div class="card p-5 text-center">
            <p class="font-semibold text-ink">Nenhuma leitura registrada ainda.</p>
            <p class="mt-1 text-sm text-muted">
              As passagens que você ler por alguns segundos (do dia, aleatórias ou escolhidas) aparecem aqui.
            </p>
            <a routerLink="/diaria" class="btn-primary mt-4">
              <app-icon name="book-open" [size]="18" />
              Começar a leitura do dia
            </a>
          </div>
        }
      } @else {
        @for (group of groups(); track group.date) {
          <h3 class="mb-2 mt-5 text-sm font-semibold uppercase tracking-[0.12em] text-muted first:mt-0">{{ group.label }}</h3>
          <ul class="card divide-y divide-line" data-testid="history-day">
            @for (r of group.items; track r.id) {
              <li>
                <a
                  [routerLink]="['/biblia', r.bookId, r.chapter]"
                  [queryParams]="{ v: range(r) }"
                  class="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
                >
                  <span class="w-12 shrink-0 text-sm tabular-nums text-muted">{{ time(r) }}</span>
                  <span class="min-w-0 flex-1 truncate font-semibold text-ink">{{ label(r) }}</span>
                  <span class="shrink-0 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-ink">{{ typeLabel(r) }}</span>
                </a>
              </li>
            }
          </ul>
        }
      }
    </section>
  `,
})
export class ReadingHistoryPage {
  private readonly history = inject(ReadingHistoryService);
  protected readonly empty = EMPTY_STATS;

  protected readonly stats = resource({
    params: () => ({ v: this.history.changes() }),
    loader: () => this.history.stats(),
  });

  protected readonly records = resource({
    params: () => ({ v: this.history.changes() }),
    loader: () => this.history.list(),
  });

  protected readonly groups = computed<DayGroup[]>(() => {
    const today = this.history.today();
    const yesterday = addDays(today, -1);
    const out: DayGroup[] = [];
    for (const r of this.records.value() ?? []) {
      let group = out.at(-1);
      if (!group || group.date !== r.date) {
        const label = r.date === today ? 'Hoje' : r.date === yesterday ? 'Ontem' : dateKeyToLongPtBr(r.date);
        group = { date: r.date, label, items: [] };
        out.push(group);
      }
      (group.items as ReadingHistoryRecord[]).push(r);
    }
    return out;
  });

  protected label(r: ReadingHistoryRecord): string {
    return formatRef(r);
  }

  protected range(r: ReadingHistoryRecord): string | null {
    return r.verseStart === undefined ? null : formatVerseRange(r.verseStart, r.verseEnd ?? r.verseStart);
  }

  protected time(r: ReadingHistoryRecord): string {
    return timePtBr(r.timestamp);
  }

  protected typeLabel(r: ReadingHistoryRecord): string {
    return READING_TYPE_LABELS[r.readingType];
  }
}
