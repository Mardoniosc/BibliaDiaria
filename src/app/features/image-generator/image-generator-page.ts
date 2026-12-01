import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ImageLayout } from '../../core/image/image-renderer';
import { getBackground, getFormat, getTextColor, worstContrast } from '../../core/image/image-templates';
import type { PassageRef } from '../../core/models/passage-ref.model';
import type { ImagePreferences } from '../../core/models/user-settings.model';
import { BibleDataService } from '../../core/services/bible-data.service';
import { BibleInstallService } from '../../core/services/bible-install.service';
import { DailyReadingService } from '../../core/services/daily-reading.service';
import {
  type GeneratedImage,
  imageContentFor,
  ImageGeneratorService,
} from '../../core/services/image-generator.service';
import { SettingsService } from '../../core/services/settings.service';
import { dateKeyToLongPtBr } from '../../core/utils/date-local';
import { formatRef, formatVerseRange, passageShareText, refToSlug, slugToRef } from '../../core/utils/passage-format';
import { AppIcon } from '../../shared/components/icon';
import { InstallProgress } from '../../shared/components/install-progress';
import { PageHeader } from '../../shared/components/page-header';
import { ImageEditorControls } from './image-editor-controls';

/** Maior lado da prévia em pixels do canvas (a exportação usa a resolução final). */
const PREVIEW_MAX = 960;

@Component({
  selector: 'app-image-generator-page',
  imports: [PageHeader, InstallProgress, ImageEditorControls, AppIcon, RouterLink],
  template: `
    <app-page-header title="Criar imagem" subtitle="Transforme a Palavra em uma imagem para compartilhar." />

    @if (!install.ready()) {
      <app-install-progress class="mb-4" />
      <p class="text-muted">O gerador fica disponível assim que a Bíblia estiver instalada no dispositivo.</p>
    } @else if (passage.value(); as p) {
      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <section aria-labelledby="previa" class="lg:sticky lg:top-20">
          <h2 id="previa" class="mb-2 text-sm font-semibold text-ink">
            Prévia · <span data-testid="image-ref">{{ p.label }}</span>
          </h2>
          <div class="flex justify-center rounded-2xl bg-surface-2 p-3">
            <canvas
              #preview
              class="block h-auto max-h-[45vh] w-auto max-w-full rounded-lg shadow-lg lg:max-h-[62vh]"
              role="img"
              [attr.aria-label]="previewLabel()"
              data-testid="image-preview"
            ></canvas>
          </div>

          @if (layout() && !layout()!.fits) {
            <p class="mt-3 rounded-xl bg-danger/10 p-3 text-sm text-ink" role="alert" data-testid="image-too-long">
              Esta passagem é longa demais para caber neste formato.
              Escolha menos versículos, o formato Stories ou o tamanho de texto "Pequeno".
              <a [routerLink]="['/biblia', p.ref.bookId, p.ref.chapter, 'versiculos']" class="font-semibold underline">Escolher versículos</a>
            </p>
          } @else if (lowContrast()) {
            <p class="mt-3 rounded-xl bg-surface-2 p-3 text-sm text-ink" role="status">
              Pouco contraste entre o texto e o fundo. Experimente a cor "Automática".
            </p>
          }

          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="btn-primary" [disabled]="!canExport() || busy()" (click)="generate()" data-testid="generate">
              <app-icon name="wand-sparkles" [size]="18" />
              Gerar imagem
            </button>
            <button type="button" class="btn-secondary" [disabled]="!canExport() || busy()" (click)="download()" data-testid="download">
              <app-icon name="download" [size]="18" />
              Baixar imagem
            </button>
            <button type="button" class="btn-secondary" [disabled]="!canExport() || busy()" (click)="share()" data-testid="share-image">
              <app-icon name="share-2" [size]="18" />
              Compartilhar imagem
            </button>
            <a [routerLink]="back().link" [queryParams]="back().params" class="btn-ghost" data-testid="back-to-reading">
              <app-icon name="arrow-left" [size]="18" />
              Voltar à leitura
            </a>
          </div>
          <p class="mt-2 min-h-5 text-sm text-muted" aria-live="polite" data-testid="image-feedback">{{ feedback() }}</p>

          @if (generated(); as g) {
            <figure class="card mt-2 flex items-center gap-4 p-3" data-testid="generated">
              <img [src]="g.url" [alt]="'Imagem gerada: ' + p.label" class="h-24 w-auto rounded-md shadow" />
              <figcaption class="text-sm text-muted">
                <span class="block font-semibold text-ink">Imagem gerada</span>
                PNG · <span data-testid="generated-size">{{ g.width }} × {{ g.height }}</span> · {{ g.kb }} KB
              </figcaption>
            </figure>
          }
        </section>

        <section aria-label="Personalização">
          <app-image-editor-controls [(prefs)]="prefs" />
        </section>
      </div>
    } @else if (passage.isLoading()) {
      <p class="text-muted" role="status">Carregando…</p>
    } @else {
      <p class="text-muted">Passagem não encontrada.</p>
      <a routerLink="/biblia" class="btn-primary mt-4">Escolher uma passagem</a>
    }
  `,
})
export class ImageGeneratorPage {
  protected readonly install = inject(BibleInstallService);
  private readonly data = inject(BibleDataService);
  private readonly daily = inject(DailyReadingService);
  private readonly images = inject(ImageGeneratorService);
  private readonly settings = inject(SettingsService);

  /** ?p=jo.3.16-18 (sem passagem: usa a leitura do dia). */
  readonly p = input<string>();
  /** ?origem=diaria|aleatoria: para onde "Voltar à leitura" leva. */
  readonly origem = input<string>();

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('preview');

  /** Preferências editáveis; começam pelas salvas e são gravadas a cada mudança. */
  protected readonly prefs = linkedSignal<boolean, ImagePreferences>({
    // Recarrega só quando as configurações terminam de carregar; gravações
    // posteriores não sobrescrevem o que está sendo editado (ex.: assinatura).
    source: () => this.settings.loaded(),
    computation: () => untracked(() => this.settings.settings().imagePreferences),
  });
  protected readonly layout = signal<ImageLayout | null>(null);
  protected readonly busy = signal(false);
  protected readonly feedback = signal('');
  protected readonly generated = signal<{
    image: GeneratedImage;
    url: string;
    key: string;
    width: number;
    height: number;
    kb: number;
  } | null>(null);

  protected readonly passage = resource({
    params: () => ({ slug: this.p(), ready: this.install.ready() }),
    loader: async ({ params }) => {
      if (!params.ready) return null;
      const ref: PassageRef = slugToRef(params.slug) ?? (await this.daily.refFor(this.daily.todayKey()));
      const verses = await this.data.getPassage(ref);
      if (!verses.length) return null;
      const date = dateKeyToLongPtBr(this.daily.todayKey());
      return { ref, verses, label: formatRef(ref), content: imageContentFor(ref, verses, date) };
    },
  });

  private readonly format = computed(() => getFormat(this.prefs().format));
  protected readonly canExport = computed(() => !!this.passage.value() && this.layout()?.fits !== false);
  protected readonly lowContrast = computed(() => {
    const prefs = this.prefs();
    const bg = getBackground(prefs.background);
    return worstContrast(getTextColor(prefs.textColor, bg), bg) < 3;
  });
  protected readonly previewLabel = computed(() => {
    const p = this.passage.value();
    const prefs = this.prefs();
    return p ? `Prévia da imagem: ${p.label}, ${getBackground(prefs.background).label}, ${this.format().label}` : 'Prévia da imagem';
  });
  protected readonly back = computed(() => {
    const p = this.passage.value();
    if (this.origem() === 'diaria') return { link: '/diaria', params: {} };
    if (this.origem() === 'aleatoria' && p) return { link: '/aleatorio', params: { p: refToSlug(p.ref) } };
    if (!p) return { link: '/biblia', params: {} };
    const r = p.ref;
    return {
      link: `/biblia/${r.bookId}/${r.chapter}`,
      params: r.verseStart === undefined ? {} : { v: formatVerseRange(r.verseStart, r.verseEnd ?? r.verseStart) },
    };
  });

  private frame = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Prévia em tempo real: redesenha no próximo quadro após qualquer mudança.
    effect(() => {
      const el = this.canvas()?.nativeElement;
      const p = this.passage.value();
      const prefs = this.prefs();
      const format = this.format();
      if (!el || !p) return;
      cancelAnimationFrame(this.frame);
      void this.images.ensureFonts(prefs).then(() => {
        this.frame = requestAnimationFrame(() => {
          const scale = Math.min(1, PREVIEW_MAX / Math.max(format.width, format.height));
          this.layout.set(this.images.renderTo(el, format, prefs, p.content, scale));
        });
      });
    });
    // Lembra a última personalização (gravação agrupada).
    effect(() => {
      const prefs = this.prefs();
      if (untracked(() => this.settings.settings().imagePreferences) === prefs) return;
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.settings.update({ imagePreferences: prefs }), 400);
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      if (this.saveTimer) clearTimeout(this.saveTimer);
      const g = this.generated();
      if (g) URL.revokeObjectURL(g.url);
    });
  }

  private currentKey(): string {
    return JSON.stringify([this.p(), this.prefs()]);
  }

  /** Gera (ou reaproveita, se nada mudou) o PNG em resolução final. */
  private async ensureGenerated(): Promise<GeneratedImage | null> {
    const p = this.passage.value();
    if (!p) return null;
    const key = this.currentKey();
    const existing = this.generated();
    if (existing?.key === key) return existing.image;
    const image = await this.images.generate(this.format(), this.prefs(), p.content, p.ref);
    if (!image.layout.fits) {
      this.feedback.set('A passagem não cabe neste formato.');
      return null;
    }
    if (existing) URL.revokeObjectURL(existing.url);
    this.generated.set({
      image,
      url: URL.createObjectURL(image.blob),
      key,
      width: image.layout.width,
      height: image.layout.height,
      kb: Math.max(1, Math.round(image.blob.size / 1024)),
    });
    return image;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.feedback.set('');
    try {
      await action();
    } catch (error) {
      this.feedback.set(error instanceof Error ? error.message : 'Não foi possível gerar a imagem.');
    } finally {
      this.busy.set(false);
    }
  }

  protected generate(): Promise<void> {
    return this.run(async () => {
      if (await this.ensureGenerated()) this.feedback.set('Imagem gerada. Agora é só baixar ou compartilhar.');
    });
  }

  protected download(): Promise<void> {
    return this.run(async () => {
      const image = await this.ensureGenerated();
      if (!image) return;
      this.images.download(image);
      this.feedback.set('Download iniciado.');
    });
  }

  protected share(): Promise<void> {
    return this.run(async () => {
      const image = await this.ensureGenerated();
      const p = this.passage.value();
      if (!image || !p) return;
      const outcome = await this.images.share(image, passageShareText(p.ref, p.verses));
      const messages: Record<typeof outcome, string> = {
        shared: 'Imagem compartilhada!',
        downloaded: 'Este navegador não compartilha imagens: o arquivo foi baixado.',
        cancelled: '',
        failed: 'Não foi possível compartilhar a imagem.',
      };
      this.feedback.set(messages[outcome]);
    });
  }
}
