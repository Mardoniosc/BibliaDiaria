import { Component, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ReadingHistoryRecord } from '../../core/models/reading.model';
import { BibleInstallService } from '../../core/services/bible-install.service';
import { DailyReadingService } from '../../core/services/daily-reading.service';
import type { FavoriteRecord } from '../../core/models/favorite.model';
import { FavoritesService } from '../../core/services/favorites.service';
import {
  EMPTY_STATS,
  READING_TYPE_LABELS,
  ReadingHistoryService,
} from '../../core/services/reading-history.service';
import { REMINDER_BODY } from '../../core/reminder/reminder-logic';
import { ReminderService } from '../../core/services/reminder.service';
import { SharingService } from '../../core/services/sharing.service';
import { CLOCK } from '../../core/utils/clock';
import { greetingFor, longDatePtBr } from '../../core/utils/date-local';
import { formatRef, formatVerseRange, passageShareText, refToSlug } from '../../core/utils/passage-format';
import type { PassageRef } from '../../core/models/passage-ref.model';
import { ContinueReading } from '../../shared/components/continue-reading';
import { AppIcon } from '../../shared/components/icon';
import { InstallProgress } from '../../shared/components/install-progress';
import { ReadingStatsCard } from '../../shared/components/reading-stats';

/** Trecho exibido no card do dia (o texto completo fica em /diaria). */
const EXCERPT_MAX = 320;

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, InstallProgress, ContinueReading, ReadingStatsCard, AppIcon],
  template: `
    <section aria-labelledby="saudacao" class="mb-6">
      <p class="text-sm text-muted first-letter:uppercase">{{ today }}</p>
      <h1 id="saudacao" class="font-display text-4xl font-semibold leading-tight text-ink">{{ greeting }}!</h1>
      <p class="mt-1 text-lg text-muted">Alimente sua fé diariamente.</p>
    </section>

    @if (reminder.due() && !stats.value()?.readToday) {
      <div class="card mb-4 flex flex-wrap items-center gap-3 border-accent p-4" role="status" data-testid="reminder-banner">
        <app-icon name="calendar-heart" [size]="24" class="shrink-0 text-accent-ink" />
        <p class="min-w-0 flex-1 text-ink">{{ reminderText }}</p>
        <a routerLink="/diaria" class="btn-primary">Ler agora</a>
      </div>
    }

    <section
      aria-labelledby="leitura-do-dia"
      class="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 p-6 text-white shadow-lg sm:p-8"
      data-testid="daily-card"
    >
      <div
        class="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-gold-300/20 blur-3xl"
        aria-hidden="true"
      ></div>
      <p class="text-xs font-semibold uppercase tracking-[0.2em] text-gold-200">Leitura do dia</p>
      @if (daily.value(); as d) {
        <h2 id="leitura-do-dia" class="mt-2 font-display text-2xl font-semibold" data-testid="daily-card-ref">{{ d.label }}</h2>
        <blockquote class="mt-3 max-w-prose font-serif text-lg leading-relaxed text-white/90">“{{ d.excerpt }}”</blockquote>
      } @else {
        <h2 id="leitura-do-dia" class="mt-2 font-display text-2xl font-semibold">A Palavra para hoje</h2>
        <p class="mt-3 max-w-prose text-white/85">
          A passagem do dia aparecerá aqui assim que os dados bíblicos estiverem instalados no dispositivo.
        </p>
      }
      <div class="mt-6 flex flex-wrap items-center gap-3">
        <a routerLink="/diaria" class="btn bg-gold-400 text-navy-950 hover:bg-gold-300">
          <app-icon name="book-open" [size]="18" />
          {{ daily.value() ? 'Ler passagem' : 'Começar leitura' }}
        </a>
        @if (daily.value(); as d) {
          <a
            routerLink="/imagem"
            [queryParams]="{ p: slug(d.ref), origem: 'diaria' }"
            class="btn border border-white/40 text-white hover:bg-white/10"
            data-testid="daily-create-image"
          >
            <app-icon name="image" [size]="18" />
            Criar imagem
          </a>
          <button type="button" class="btn border border-white/40 text-white hover:bg-white/10" (click)="shareDaily()">
            <app-icon name="share-2" [size]="18" />
            Compartilhar
          </button>
        }
      </div>
      <p class="mt-2 min-h-5 text-sm text-white/85" aria-live="polite">{{ feedback() }}</p>
    </section>

    <app-install-progress class="mb-4" />

    <section aria-labelledby="constancia" class="mb-6">
      <h2 id="constancia" class="sr-only">Sua constância</h2>
      <app-reading-stats [stats]="stats.value() ?? empty" />
    </section>

    <app-continue-reading class="mb-4" />

    <section aria-label="Atalhos" class="mb-8 grid gap-3 sm:grid-cols-2">
      <a routerLink="/aleatorio" class="card flex items-center gap-4 p-4 transition-colors hover:bg-surface-2">
        <span class="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
          <app-icon name="shuffle" [size]="22" />
        </span>
        <span>
          <span class="block font-semibold text-ink">Passagem aleatória</span>
          <span class="block text-sm text-muted">Surpreenda-me com a Palavra</span>
        </span>
      </a>
      <a routerLink="/biblia" class="card flex items-center gap-4 p-4 transition-colors hover:bg-surface-2">
        <span class="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
          <app-icon name="compass" [size]="22" />
        </span>
        <span>
          <span class="block font-semibold text-ink">Escolher passagem</span>
          <span class="block text-sm text-muted">Livro, capítulo e versículos</span>
        </span>
      </a>
    </section>

    @if (recent.value()?.length) {
      <section aria-labelledby="ultimas" class="mb-8">
        <div class="mb-3 flex items-baseline justify-between gap-2">
          <h2 id="ultimas" class="font-display text-2xl font-semibold text-ink">Últimas leituras</h2>
          <a routerLink="/historico" class="text-sm font-semibold text-accent-ink underline-offset-4 hover:underline">Ver histórico</a>
        </div>
        <ul class="card divide-y divide-line" data-testid="recent-readings">
          @for (r of recent.value(); track r.id) {
            <li>
              <a
                [routerLink]="['/biblia', r.bookId, r.chapter]"
                [queryParams]="{ v: range(r) }"
                class="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
              >
                <span class="min-w-0 flex-1 truncate font-semibold text-ink">{{ label(r) }}</span>
                <span class="shrink-0 text-xs text-muted">{{ typeLabel(r) }}</span>
                <app-icon name="chevron-right" [size]="18" class="text-muted" />
              </a>
            </li>
          }
        </ul>
      </section>
    }

    <section aria-labelledby="favoritas" class="mb-8">
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="favoritas" class="font-display text-2xl font-semibold text-ink">Passagens favoritas</h2>
        @if (favorites.value()?.length) {
          <a routerLink="/favoritos" class="text-sm font-semibold text-accent-ink underline-offset-4 hover:underline">Ver todas</a>
        }
      </div>
      @if (favorites.value()?.length) {
        <ul class="grid gap-3 sm:grid-cols-3" data-testid="dashboard-favorites">
          @for (f of favorites.value(); track f.id) {
            <li>
              <a
                [routerLink]="['/biblia', f.bookId, f.chapter]"
                [queryParams]="{ v: favRange(f) }"
                class="card flex h-full flex-col gap-1 p-4 transition-colors hover:bg-surface-2"
              >
                <span class="flex items-center gap-1.5 text-sm font-semibold text-accent-ink">
                  <app-icon name="heart" [size]="14" class="text-danger [&_svg]:fill-current" />
                  {{ label(f) }}
                </span>
                <span class="line-clamp-3 font-serif text-sm text-ink">{{ f.text }}</span>
              </a>
            </li>
          }
        </ul>
      } @else {
        <p class="card p-4 text-sm text-muted">
          Toque no coração ao ler uma passagem para guardá-la aqui.
        </p>
      }
    </section>
  `,
})
export class DashboardPage {
  private readonly install = inject(BibleInstallService);
  private readonly dailyService = inject(DailyReadingService);
  private readonly history = inject(ReadingHistoryService);
  private readonly sharing = inject(SharingService);
  protected readonly reminder = inject(ReminderService);
  protected readonly reminderText = REMINDER_BODY;
  private readonly favoritesService = inject(FavoritesService);
  private readonly now = new Date(inject(CLOCK)());

  protected readonly greeting = greetingFor(this.now);
  protected readonly today = longDatePtBr(this.now);
  protected readonly empty = EMPTY_STATS;
  protected readonly feedback = signal('');

  protected readonly daily = resource({
    params: () => ({ ready: this.install.ready() }),
    loader: async ({ params }) => {
      if (!params.ready) return null;
      const d = await this.dailyService.today();
      if (d.verses.length === 0) return null;
      const full = d.verses.map((v) => v.text).join(' ');
      const excerpt = full.length > EXCERPT_MAX ? `${full.slice(0, full.lastIndexOf(' ', EXCERPT_MAX))}…` : full;
      return { ...d, label: formatRef(d.ref), excerpt };
    },
  });

  protected readonly stats = resource({
    params: () => ({ v: this.history.changes() }),
    loader: () => this.history.stats(),
  });

  protected readonly recent = resource({
    params: () => ({ v: this.history.changes() }),
    loader: () => this.history.list(3),
  });

  protected readonly favorites = resource({
    params: () => ({ v: this.favoritesService.changes() }),
    loader: () => this.favoritesService.list(3),
  });

  protected favRange(f: FavoriteRecord): string {
    return formatVerseRange(f.verseStart, f.verseEnd);
  }

  protected slug(ref: PassageRef): string {
    return refToSlug(ref);
  }

  protected label(r: ReadingHistoryRecord | FavoriteRecord): string {
    return formatRef(r);
  }

  protected range(r: ReadingHistoryRecord): string | null {
    return r.verseStart === undefined ? null : formatVerseRange(r.verseStart, r.verseEnd ?? r.verseStart);
  }

  protected typeLabel(r: ReadingHistoryRecord): string {
    return READING_TYPE_LABELS[r.readingType];
  }

  protected async shareDaily(): Promise<void> {
    const d = this.daily.value();
    if (!d) return;
    const outcome = await this.sharing.shareText(passageShareText(d.ref, d.verses));
    if (outcome === 'copied') this.flash('Compartilhamento indisponível: texto copiado.');
    else if (outcome === 'failed') this.flash('Não foi possível compartilhar.');
  }

  private flash(message: string): void {
    this.feedback.set(message);
    setTimeout(() => this.feedback() === message && this.feedback.set(''), 3000);
  }
}
