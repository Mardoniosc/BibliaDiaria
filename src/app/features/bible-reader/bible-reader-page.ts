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
import type { AnnotationRecord } from '../../core/models/annotation.model';
import { AnnotationsService } from '../../core/services/annotations.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { ReadingHistoryService } from '../../core/services/reading-history.service';
import { SettingsService } from '../../core/services/settings.service';
import { SharingService } from '../../core/services/sharing.service';
import { formatRef, parseVerseRange, passageShareText, refToSlug } from '../../core/utils/passage-format';
import { InstallProgress } from '../../shared/components/install-progress';
import { AppIcon } from '../../shared/components/icon';
import { DialogsService } from '../../shared/dialogs/dialogs.service';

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
              <sup class="mr-1 select-none font-sans text-[0.65em] font-semibold text-accent-ink">{{ verse.verse }}</sup>
              @if (marks().favorites.has(verse.verse)) {
                <app-icon name="heart" [size]="14" class="mr-1 inline-block align-baseline text-danger [&_svg]:fill-current" data-testid="favorite-mark" />
                <span class="sr-only">(favorito)</span>
              }{{ verse.text }}
            </p>
            @for (note of marks().notesAfter.get(verse.verse) ?? []; track note.id) {
              <aside
                class="my-2 ml-4 flex items-start gap-2 rounded-xl border-l-4 border-accent bg-surface-2 p-3 font-sans text-sm text-ink"
                [attr.aria-label]="'Anotação sobre ' + label(note)"
                data-testid="annotation-note"
              >
                <app-icon name="notebook-pen" [size]="16" class="mt-0.5 shrink-0 text-accent-ink" />
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-accent-ink">Minha anotação · {{ label(note) }}</p>
                  <p class="line-clamp-4 whitespace-pre-line">{{ note.content }}</p>
                </div>
                <button type="button" class="btn-ghost min-h-9 shrink-0 px-2 text-xs" (click)="editNote(note)" [attr.aria-label]="'Editar anotação sobre ' + label(note)">
                  Editar
                </button>
              </aside>
            }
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
          <div class="card mx-auto flex max-w-xl flex-wrap items-center gap-1 p-2 shadow-lg sm:flex-nowrap sm:pl-4">
            <p class="w-full min-w-0 truncate px-2 pt-1 text-sm font-semibold text-ink sm:w-auto sm:flex-1 sm:p-0" aria-live="polite" data-testid="selection-label">
              {{ feedback() || label(ref) }}
            </p>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="selectionFavorite() ? 'Remover dos favoritos' : 'Favoritar'"
              [attr.aria-pressed]="selectionFavorite()"
              (click)="toggleFavorite()"
              data-testid="selection-favorite"
            >
              <app-icon name="heart" [size]="20" [class]="selectionFavorite() ? 'text-danger [&_svg]:fill-current' : ''" />
            </button>
            <button type="button" class="icon-btn" aria-label="Adicionar anotação" (click)="annotate()" data-testid="selection-annotate">
              <app-icon name="notebook-pen" [size]="20" />
            </button>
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
  private readonly favorites = inject(FavoritesService);
  private readonly annotations = inject(AnnotationsService);
  private readonly dialogs = inject(DialogsService);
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

  /** Favoritos e anotações do capítulo (marcadores no texto). */
  private readonly marksResource = resource({
    params: () => ({
      bookId: this.bookId(),
      chapter: this.chapterNumber(),
      f: this.favorites.changes(),
      a: this.annotations.changes(),
      ready: this.install.ready(),
    }),
    loader: async ({ params }) => {
      if (!params.ready) return null;
      const [favs, notes] = await Promise.all([
        this.favorites.forChapter(params.bookId, params.chapter),
        this.annotations.forChapter(params.bookId, params.chapter),
      ]);
      return { favs, notes };
    },
  });

  protected readonly marks = computed(() => {
    const value = this.marksResource.value();
    const verses = this.content.value()?.verses ?? [];
    const favorites = new Set<number>();
    const notesAfter = new Map<number, AnnotationRecord[]>();
    if (!value) return { favorites, notesAfter };
    for (const f of value.favs) for (const v of verses) if (v.verse >= f.verseStart && v.verse <= f.verseEnd) favorites.add(v.verse);
    for (const note of value.notes) {
      // A anotação aparece logo após o último versículo existente do intervalo.
      const inRange = verses.filter((v) => v.verse >= note.verseStart && v.verse <= note.verseEnd);
      const anchor = (inRange.at(-1) ?? verses.at(-1))?.verse;
      if (anchor === undefined) continue;
      notesAfter.set(anchor, [...(notesAfter.get(anchor) ?? []), note]);
    }
    return { favorites, notesAfter };
  });

  /** A seleção atual é exatamente um favorito? */
  private readonly selectionFavoriteResource = resource({
    params: () => ({ ref: this.selectionRef(), f: this.favorites.changes() }),
    loader: ({ params }) => (params.ref ? this.favorites.isFavorite(params.ref, this.selectedVerses()) : Promise.resolve(false)),
  });
  protected readonly selectionFavorite = computed(() => this.selectionFavoriteResource.value() === true);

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

  private selectedVerses() {
    const ref = this.selectionRef();
    const c = this.content.value();
    if (!ref || !c) return [];
    return c.verses.filter((v) => v.verse >= ref.verseStart && v.verse <= ref.verseEnd);
  }

  protected async toggleFavorite(): Promise<void> {
    const ref = this.selectionRef();
    if (!ref) return;
    const added = await this.favorites.toggle(ref, this.selectedVerses());
    this.flash(added ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
  }

  protected async annotate(): Promise<void> {
    const ref = this.selectionRef();
    if (!ref) return;
    const verses = this.selectedVerses();
    const range = {
      bookId: ref.bookId,
      chapter: ref.chapter,
      verseStart: verses[0]?.verse ?? ref.verseStart,
      verseEnd: verses.at(-1)?.verse ?? ref.verseEnd,
    };
    // Já existe anotação exatamente neste intervalo: edita a mesma.
    const existing = this.marksResource.value()?.notes.find((n) => n.verseStart === range.verseStart && n.verseEnd === range.verseEnd);
    const result = await this.dialogs.annotation({ range, ...(existing ? { annotation: existing } : {}) });
    if (result === 'saved') {
      this.clearSelection();
      this.flash('Anotação salva');
    }
  }

  protected async editNote(note: AnnotationRecord): Promise<void> {
    await this.dialogs.annotation({ range: note, annotation: note });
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
