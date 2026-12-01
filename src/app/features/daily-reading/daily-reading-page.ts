import { Component, computed, effect, inject, resource, signal } from '@angular/core';

import { BibleInstallService } from '../../core/services/bible-install.service';
import { DailyReadingService } from '../../core/services/daily-reading.service';
import { ReadingHistoryService } from '../../core/services/reading-history.service';
import { dateKeyToLongPtBr } from '../../core/utils/date-local';
import { formatRef } from '../../core/utils/passage-format';
import { AppIcon } from '../../shared/components/icon';
import { InstallProgress } from '../../shared/components/install-progress';
import { PageHeader } from '../../shared/components/page-header';
import { PassageActions } from '../../shared/components/passage-actions';
import { PassageText } from '../../shared/components/passage-text';

@Component({
  selector: 'app-daily-reading-page',
  imports: [PageHeader, InstallProgress, PassageText, PassageActions, AppIcon],
  template: `
    <app-page-header title="Leitura do dia" [eyebrow]="dateLabel()" subtitle="A mesma passagem durante todo o dia." />

    @if (!install.ready()) {
      <app-install-progress class="mb-4" />
      <p class="text-muted">A passagem de hoje aparece assim que a Bíblia estiver instalada no dispositivo.</p>
    } @else if (daily.value(); as d) {
      <article class="card p-5 sm:p-6" aria-labelledby="ref-do-dia">
        <h2 id="ref-do-dia" class="mb-3 font-display text-2xl font-semibold text-ink" data-testid="daily-ref">{{ refLabel() }}</h2>
        <app-passage-text [verses]="d.verses" />
      </article>

      <app-passage-actions class="mt-4" [passage]="d.ref" [verses]="d.verses" origin="diaria" />

      @if (recorded()) {
        <p class="mt-2 inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-ink" role="status" data-testid="daily-recorded">
          <app-icon name="circle-check" [size]="16" />
          Leitura de hoje registrada no seu histórico
        </p>
      }
    } @else if (daily.isLoading()) {
      <p class="text-muted" role="status">Carregando…</p>
    } @else if (daily.error()) {
      <p class="text-muted" role="alert">Não foi possível carregar a leitura do dia.</p>
    }
  `,
})
export class DailyReadingPage {
  protected readonly install = inject(BibleInstallService);
  private readonly service = inject(DailyReadingService);
  private readonly history = inject(ReadingHistoryService);

  protected readonly recorded = signal(false);
  protected readonly dateLabel = signal(dateKeyToLongPtBr(this.service.todayKey()));

  protected readonly daily = resource({
    params: () => ({ ready: this.install.ready() }),
    loader: ({ params }) => (params.ready ? this.service.today() : Promise.resolve(null)),
  });

  protected readonly refLabel = computed(() => {
    const d = this.daily.value();
    return d ? formatRef(d.ref) : '';
  });

  constructor() {
    void this.history.hasReadToday('daily').then((done) => done && this.recorded.set(true));
    // Conta como lida depois de alguns segundos com a passagem aberta.
    effect((onCleanup) => {
      const d = this.daily.value();
      if (!d || d.verses.length === 0) return;
      onCleanup(this.history.track(d.ref, 'daily', () => this.recorded.set(true)));
    });
  }
}
