import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  OnDestroy,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { FONT_SIZE_RANGE } from '../../core/models/user-settings.model';
import { BibleDataService } from '../../core/services/bible-data.service';
import { BibleInstallService } from '../../core/services/bible-install.service';
import { BibleReaderService } from '../../core/services/bible-reader.service';
import { ReadingHistoryService } from '../../core/services/reading-history.service';
import { SettingsService } from '../../core/services/settings.service';
import { SharingService } from '../../core/services/sharing.service';
import { formatRef, parseVerseRange, passageShareText, refToSlug } from '../../core/utils/passage-format';
import { InstallProgress } from '../../shared/components/install-progress';
import { AppIcon } from '../../shared/components/icon';

@Component({
  selector: 'app-bible-reader-page',
  imports: [RouterLink, InstallProgress, AppIcon],
  template: `
    @if (book(); as b) {
      <div
        class="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 flex items-center gap-1 border-b border-line bg-canvas/95 px-2 py-1 backdrop-blur lg:-mx-8 lg:px-6"
      >
        <a [routerLink]="['/biblia', b.id]" class="icon-btn" [attr.aria-label]="'Capítulos de ' + b.name">
          <app-icon name="list-ordered" [size]="20" />
        </a>
        <h1 class="min-w-0 flex-1 truncate font-display text-2xl font-semibold text-ink" data-testid="reader-title">
          {{ b.name }} {{ chapterNumber() }}
        </h1>
        <button type="button" class="icon-btn" aria-label="Diminuir fonte" [disabled]="fontSize() <= fontMin" (click)="changeFont(-1)">
          <app-icon name="a-arrow-down" [size]="20" />
        </button>
        <button type="button" class="icon-btn" aria-label="Aumentar fonte" [disabled]="fontSize() >= fontMax" (click)="changeFont(1)">
          <app-icon name="a-arrow-up" [size]="20" />
        </button>
        @if (neighbors().prev; as p) {
          <a [routerLink]="['/biblia', p.bookId, p.chapter]" class="icon-btn" [attr.aria-label]="'Capítulo anterior: ' + label(p)">
            <app-icon name="chevron-left" [size]="22" />
          </a>
        }
        @if (neighbors().next; as n) {
          <a [routerLink]="['/biblia', n.bookId, n.chapter]" class="icon-btn" [attr.aria-label]="'Próximo capítulo: ' + label(n)">
            <app-icon name="chevron-right" [size]="22" />
          </a>
        }
      </div>

      @if (!install.ready()) {
        <app-install-progress class="mb-4" />
        <p class="text-muted">O texto aparece assim que a Bíblia estiver instalada no dispositivo.</p>
      } @else if (content.value(); as c) {
        @if (c.note) {
          <p class="mb-4 flex gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted" role="note">
            <app-icon name="info" [size]="18" class="mt-0.5 shrink-0" />
            {{ c.note }}
          </p>
        }
        <article #article class="pb-6 font-serif text-ink" [attr.aria-label]="b.name + ' capítulo ' + c.chapter" lang="pt">
          @for (verse of c.verses; track verse.vid) {
            <p
              [id]="'v' + verse.verse"
              [attr.data-verse]="verse.verse"
              class="-mx-2 cursor-pointer scroll-mt-32 rounded-lg px-2 py-1 transition-colors"
              [class]="verseClass(verse.verse)"
              [style.font-size]="'var(--reader-font-size)'"
              [style.line-height]="'var(--reader-line-height)'"
              role="button"
              tabindex="0"
              [attr.aria-pressed]="isSelected(verse.verse)"
              (click)="toggle(verse.verse)"
              (keydown.enter)="toggle(verse.verse)"
              (keydown.space)="$event.preventDefault(); toggle(verse.verse)"
            >
              <sup class="mr-1 select-none font-sans text-[0.65em] font-semibold text-accent-ink">{{ verse.verse }}</sup>{{ verse.text }}
            </p>
          }
        </article>

        <nav class="mb-28 grid grid-cols-2 gap-3 border-t border-line pt-4 lg:mb-8" aria-label="Capítulos vizinhos">
          @if (neighbors().prev; as p) {
            <a [routerLink]="['/biblia', p.bookId, p.chapter]" class="card flex items-center gap-2 p-3 text-sm hover:bg-surface-2">
              <app-icon name="chevron-left" [size]="18" class="text-muted" />
              <span><span class="block text-xs text-muted">Anterior</span><span class="font-semibold text-ink">{{ label(p) }}</span></span>
            </a>
          } @else {
            <span></span>
          }
          @if (neighbors().next; as n) {
            <a [routerLink]="['/biblia', n.bookId, n.chapter]" class="card flex items-center justify-end gap-2 p-3 text-right text-sm hover:bg-surface-2" data-testid="next-chapter">
              <span><span class="block text-xs text-muted">Próximo</span><span class="font-semibold text-ink">{{ label(n) }}</span></span>
              <app-icon name="chevron-right" [size]="18" class="text-muted" />
            </a>
          }
        </nav>
      } @else if (content.isLoading()) {
        <p class="text-muted" role="status">Carregando…</p>
      } @else {
        <p class="text-muted">Capítulo não encontrado.</p>
        <a [routerLink]="['/biblia', b.id]" class="btn-primary mt-4">Ver capítulos de {{ b.name }}</a>
      }

      @if (selectionRef(); as ref) {
        <div class="fixed inset-x-0 bottom-20 z-30 px-4 lg:bottom-6 lg:left-64" role="region" aria-label="Versículos selecionados">
          <div class="card mx-auto flex max-w-xl items-center gap-1 p-2 pl-4 shadow-lg">
            <p class="min-w-0 flex-1 truncate text-sm font-semibold text-ink" aria-live="polite" data-testid="selection-label">
              {{ feedback() || label(ref) }}
            </p>
            <button type="button" class="icon-btn" aria-label="Copiar" (click)="copy()">
              <app-icon name="copy" [size]="20" />
            </button>
            <button type="button" class="icon-btn" aria-label="Compartilhar" (click)="share()">
              <app-icon name="share-2" [size]="20" />
            </button>
            <a routerLink="/imagem" [queryParams]="{ p: slug(ref) }" class="icon-btn" aria-label="Criar imagem" data-testid="selection-image">
              <app-icon name="image" [size]="20" />
            </a>
            <button type="button" class="icon-btn" aria-label="Limpar seleção" (click)="clearSelection()">
              <app-icon name="x" [size]="20" />
            </button>
          </div>
        </div>
      }
    } @else {
      <h1 class="font-display text-3xl font-semibold text-ink">Livro não encontrado</h1>
      <a routerLink="/biblia" class="btn-primary mt-4">Ver todos os livros</a>
    }
  `,
})
export class BibleReaderPage implements OnDestroy {
  private readonly data = inject(BibleDataService);
  protected readonly install = inject(BibleInstallService);
  private readonly reader = inject(BibleReaderService);
  private readonly settings = inject(SettingsService);
  private readonly sharing = inject(SharingService);
  private readonly history = inject(ReadingHistoryService);
  private readonly injector = inject(Injector);

  readonly bookId = input.required<string>();
  readonly chapter = input.required<string>();
  /** ?v=16 ou ?v=16-18: destaca e rola até o intervalo. */
  readonly v = input<string>();
  /** ?origem=diaria|aleatoria: tipo registrado no histórico (padrão: escolhida). */
  readonly origem = input<string>();

  private readonly article = viewChild<ElementRef<HTMLElement>>('article');
  private observer: IntersectionObserver | null = null;
  private trackingEnabled = false;

  protected readonly fontMin = FONT_SIZE_RANGE.min;
  protected readonly fontMax = FONT_SIZE_RANGE.max;
  protected readonly fontSize = this.settings.fontSize;

  protected readonly book = computed(() => this.data.getBook(this.bookId()));
  protected readonly chapterNumber = computed(() => Number(this.chapter()));
  protected readonly neighbors = computed(() => this.data.neighbors(this.bookId(), this.chapterNumber()));
  protected readonly range = computed(() => parseVerseRange(this.v()));

  protected readonly selStart = signal<number | null>(null);
  protected readonly selEnd = signal<number | null>(null);
  protected readonly feedback = signal('');

  protected readonly content = resource({
    params: () => ({ bookId: this.bookId(), chapter: this.chapterNumber(), ready: this.install.ready() }),
    loader: ({ params }) => (params.ready ? this.data.getChapter(params.bookId, params.chapter) : Promise.resolve(null)),
  });

  protected readonly selectionRef = computed(() => {
    const s = this.selStart();
    if (s === null) return null;
    return { bookId: this.bookId(), chapter: this.chapterNumber(), verseStart: s, verseEnd: this.selEnd() ?? s };
  });

  constructor() {
    // Ao trocar de capítulo: limpa a seleção.
    effect(() => {
      this.bookId();
      this.chapterNumber();
      untracked(() => this.clearSelection());
    });
    // Registra a leitura no histórico após alguns segundos com o capítulo aberto.
    effect((onCleanup) => {
      const c = this.content.value();
      if (!c) return;
      const range = untracked(() => this.range());
      const origin = untracked(() => this.origem());
      const type = origin === 'diaria' ? 'daily' : origin === 'aleatoria' ? 'random' : 'manual';
      const ref = range
        ? { bookId: c.book.id, chapter: c.chapter, verseStart: range.start, verseEnd: range.end }
        : { bookId: c.book.id, chapter: c.chapter };
      onCleanup(this.history.track(ref, type));
    });
    // Após renderizar o capítulo: posiciona a rolagem e passa a registrar a posição de leitura.
    effect(() => {
      const c = this.content.value();
      if (!c) return;
      untracked(() => afterNextRender(() => this.onChapterRendered(), { injector: this.injector }));
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    void this.reader.flush();
  }

  protected label(ref: { bookId: string; chapter: number; verseStart?: number; verseEnd?: number }): string {
    return formatRef(ref);
  }

  protected slug(ref: { bookId: string; chapter: number; verseStart?: number; verseEnd?: number }): string {
    return refToSlug(ref);
  }

  protected isSelected(verse: number): boolean {
    const s = this.selStart();
    return s !== null && verse >= s && verse <= (this.selEnd() ?? s);
  }

  protected verseClass(verse: number): string {
    if (this.isSelected(verse)) return 'bg-accent/25';
    const r = this.range();
    if (r && verse >= r.start && verse <= r.end) return 'bg-accent/10 hover:bg-accent/15';
    return 'hover:bg-surface-2';
  }

  protected toggle(verse: number): void {
    const s = this.selStart();
    const e = this.selEnd() ?? s;
    if (s === null) {
      this.selStart.set(verse);
      this.selEnd.set(null);
    } else if (s === verse && e === verse) {
      this.clearSelection();
    } else {
      this.selStart.set(Math.min(s, verse));
      this.selEnd.set(Math.max(e!, verse));
    }
    this.feedback.set('');
  }

  protected clearSelection(): void {
    this.selStart.set(null);
    this.selEnd.set(null);
    this.feedback.set('');
  }

  protected changeFont(delta: number): void {
    void this.settings.update({ fontSize: this.fontSize() + delta });
  }

  protected async copy(): Promise<void> {
    const text = this.selectedText();
    if (!text) return;
    const ok = await this.sharing.copyText(text);
    this.flash(ok ? 'Texto copiado!' : 'Não foi possível copiar.');
  }

  protected async share(): Promise<void> {
    const text = this.selectedText();
    if (!text) return;
    const outcome = await this.sharing.shareText(text);
    if (outcome === 'copied') this.flash('Compartilhamento indisponível: texto copiado.');
    else if (outcome === 'failed') this.flash('Não foi possível compartilhar.');
  }

  private selectedText(): string | null {
    const ref = this.selectionRef();
    const c = this.content.value();
    if (!ref || !c) return null;
    const verses = c.verses.filter((v) => v.verse >= ref.verseStart && v.verse <= ref.verseEnd);
    return passageShareText(ref, verses);
  }

  private flash(message: string): void {
    this.feedback.set(message);
    setTimeout(() => this.feedback() === message && this.feedback.set(''), 2500);
  }

  private onChapterRendered(): void {
    const el = this.article()?.nativeElement;
    const c = this.content.value();
    if (!el || !c) return;
    this.trackingEnabled = false;

    const range = this.range();
    const last = this.reader.lastPosition();
    let target: number | null = null;
    if (range) target = range.start;
    else if (last && last.bookId === c.book.id && last.chapter === c.chapter && last.verse > c.verses[0].verse) target = last.verse;

    if (target !== null) {
      el.querySelector(`[data-verse="${target}"]`)?.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo({ top: 0 });
    }
    if (!range && target === null) this.reader.savePosition(c.book.id, c.chapter, c.verses[0].verse);
    this.observeVerses(el, c.book.id, c.chapter);
    // Só começa a registrar depois que a rolagem inicial terminou; nesse
    // momento grava o que estiver visível (o leitor pode já ter rolado).
    setTimeout(() => {
      this.trackingEnabled = true;
      if (this.visible.size) this.reader.savePosition(c.book.id, c.chapter, Math.min(...this.visible));
    }, 400);
  }

  private readonly visible = new Set<number>();

  private observeVerses(el: HTMLElement, bookId: string, chapter: number): void {
    this.observer?.disconnect();
    this.visible.clear();
    if (typeof IntersectionObserver === 'undefined') return;
    const visible = this.visible;
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset['verse']);
          if (entry.isIntersecting) visible.add(n);
          else visible.delete(n);
        }
        if (this.trackingEnabled && visible.size) {
          this.reader.savePosition(bookId, chapter, Math.min(...visible));
        }
      },
      { rootMargin: '-120px 0px -55% 0px' },
    );
    el.querySelectorAll('[data-verse]').forEach((p) => this.observer!.observe(p));
  }
}
