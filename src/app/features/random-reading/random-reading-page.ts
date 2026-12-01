import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { BibleDataService } from '../../core/services/bible-data.service';
import { BibleInstallService } from '../../core/services/bible-install.service';
import {
  isRandomMode,
  RANDOM_MODES,
  type RandomMode,
  RandomPassageService,
} from '../../core/services/random-passage.service';
import { ReadingHistoryService } from '../../core/services/reading-history.service';
import { formatRef, refToSlug, slugToRef } from '../../core/utils/passage-format';
import { AppIcon } from '../../shared/components/icon';
import { InstallProgress } from '../../shared/components/install-progress';
import { PageHeader } from '../../shared/components/page-header';
import { PassageActions } from '../../shared/components/passage-actions';
import { PassageText } from '../../shared/components/passage-text';

@Component({
  selector: 'app-random-reading-page',
  imports: [PageHeader, InstallProgress, PassageText, PassageActions, AppIcon],
  template: `
    <app-page-header title="Surpreenda-me com a Palavra" subtitle="Uma passagem bíblica aleatória, sempre com frases completas." />

    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Tipo de sorteio</legend>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        @for (m of modes; track m.id) {
          <label
            class="card flex cursor-pointer flex-col gap-0.5 p-3 transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          >
            <input
              type="radio"
              name="modo"
              class="sr-only"
              [value]="m.id"
              [checked]="mode() === m.id"
              (change)="setMode(m.id)"
            />
            <span class="text-sm font-semibold text-ink">{{ m.label }}</span>
            <span class="text-xs text-muted">{{ m.description }}</span>
          </label>
        }
      </div>
    </fieldset>

    @if (!install.ready()) {
      <app-install-progress class="mb-4" />
      <p class="text-muted">O sorteio fica disponível assim que a Bíblia estiver instalada no dispositivo.</p>
    } @else {
      <button type="button" class="btn-primary w-full sm:w-auto" [disabled]="drawing()" (click)="draw()" data-testid="draw">
        <app-icon [name]="passage.value() ? 'refresh-cw' : 'sparkles'" [size]="18" />
        {{ passage.value() ? 'Sortear outra passagem' : 'Surpreenda-me com a Palavra' }}
      </button>
      @if (error()) {
        <p class="mt-3 text-sm text-danger" role="alert">{{ error() }}</p>
      }

      @if (passage.value(); as p) {
        <article class="card mt-5 p-5 sm:p-6" aria-labelledby="ref-sorteada">
          <h2
            #resultHeading
            id="ref-sorteada"
            tabindex="-1"
            class="mb-3 font-display text-2xl font-semibold text-ink outline-none"
            data-testid="random-ref"
          >{{ p.label }}</h2>
          <app-passage-text [verses]="p.verses" />
        </article>
        <app-passage-actions class="mt-4" [passage]="p.ref" [verses]="p.verses" origin="aleatoria" />
      } @else if (passage.isLoading()) {
        <p class="mt-4 text-muted" role="status">Carregando…</p>
      }
    }
  `,
})
export class RandomReadingPage {
  protected readonly install = inject(BibleInstallService);
  private readonly random = inject(RandomPassageService);
  private readonly data = inject(BibleDataService);
  private readonly history = inject(ReadingHistoryService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  /** ?modo=versiculo|trecho|passagem|capitulo */
  readonly modo = input<string>();
  /** ?p=jo.3.16-18 (passagem sorteada, mantida ao voltar e ao recarregar) */
  readonly p = input<string>();

  protected readonly modes = RANDOM_MODES;
  protected readonly drawing = signal(false);
  protected readonly error = signal('');
  private readonly resultHeading = viewChild<ElementRef<HTMLElement>>('resultHeading');
  private focusAfterDraw = false;

  protected readonly mode = computed<RandomMode>(() => {
    const m = this.modo();
    return isRandomMode(m) ? m : 'trecho';
  });

  private readonly ref = computed(() => slugToRef(this.p()));

  protected readonly passage = resource({
    params: () => ({ ref: this.ref(), ready: this.install.ready() }),
    loader: async ({ params }) => {
      if (!params.ready || !params.ref) return null;
      const verses = await this.data.getPassage(params.ref);
      return verses.length ? { ref: params.ref, verses, label: formatRef(params.ref) } : null;
    },
  });

  constructor() {
    effect((onCleanup) => {
      const p = this.passage.value();
      if (!p) return;
      onCleanup(this.history.track(p.ref, 'random'));
      if (this.focusAfterDraw) {
        this.focusAfterDraw = false;
        afterNextRender(() => this.resultHeading()?.nativeElement.focus(), { injector: this.injector });
      }
    });
  }

  protected setMode(mode: RandomMode): void {
    void this.router.navigate([], { queryParams: { modo: mode }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected async draw(): Promise<void> {
    this.drawing.set(true);
    this.error.set('');
    try {
      const result = await this.random.draw(this.mode());
      this.focusAfterDraw = true;
      await this.router.navigate([], {
        queryParams: { modo: this.mode(), p: refToSlug(result.ref) },
        replaceUrl: true,
      });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível sortear uma passagem.');
    } finally {
      this.drawing.set(false);
    }
  }
}
