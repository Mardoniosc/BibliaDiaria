import { Component, model } from '@angular/core';

import {
  IMAGE_BACKGROUNDS,
  IMAGE_FONTS,
  IMAGE_FORMATS,
  type ImageAlign,
  type ImageBackground,
  type ImageEmblem,
  TEXT_COLORS,
  TEXT_SCALES,
} from '../../core/image/image-templates';
import { type ImagePreferences, SIGNATURE_MAX } from '../../core/models/user-settings.model';
import { AppIcon } from '../../shared/components/icon';
import type { IconName } from '../../shared/icons';

type BoolKey = 'frame' | 'light' | 'texture' | 'divider' | 'showTranslation' | 'showAppName' | 'showDate';

/** Controles do editor de imagem (todos com rádios/caixas nativos, acessíveis por teclado). */
@Component({
  selector: 'app-image-editor-controls',
  imports: [AppIcon],
  template: `
    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Formato</legend>
      <div class="grid grid-cols-2 gap-2">
        @for (f of formats; track f.id) {
          <label [class]="optionClass">
            <input type="radio" name="img-format" class="sr-only" [checked]="prefs().format === f.id" (change)="set('format', f.id)" />
            <span class="text-sm font-semibold text-ink">{{ f.label }}</span>
            <span class="text-xs text-muted">{{ f.description }}</span>
          </label>
        }
      </div>
    </fieldset>

    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Fundo</legend>
      <div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
        @for (b of backgrounds; track b.id) {
          <label
            class="flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1 text-center has-[:checked]:bg-accent/15 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          >
            <input type="radio" name="img-bg" class="sr-only" [checked]="prefs().background === b.id" (change)="set('background', b.id)" />
            <span
              class="block aspect-square w-full rounded-lg border-2 border-line"
              [class.border-accent]="prefs().background === b.id"
              [style.background]="swatch(b)"
              aria-hidden="true"
            ></span>
            <span class="text-[0.7rem] leading-tight text-ink">{{ b.label }}</span>
          </label>
        }
      </div>
    </fieldset>

    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Fonte</legend>
      <div class="grid grid-cols-2 gap-2">
        @for (f of fonts; track f.id) {
          <label [class]="optionClass">
            <input type="radio" name="img-font" class="sr-only" [checked]="prefs().font === f.id" (change)="set('font', f.id)" />
            <span
              class="text-lg leading-tight text-ink"
              [style.font-family]="fontCss(f.family)"
              [style.font-style]="f.style"
              [style.font-weight]="f.weight"
              >{{ f.label }}</span
            >
            <span class="text-xs text-muted">{{ f.category }}</span>
          </label>
        }
      </div>
    </fieldset>

    <div class="mb-5 flex flex-wrap gap-x-8 gap-y-5">
      <fieldset>
        <legend class="mb-2 text-sm font-semibold text-ink">Tamanho do texto</legend>
        <div class="flex gap-2">
          @for (s of scales; track s.id) {
            <label [class]="chipClass">
              <input type="radio" name="img-scale" class="sr-only" [checked]="prefs().textScale === s.id" (change)="set('textScale', s.id)" />
              {{ s.label }}
            </label>
          }
        </div>
        <p class="mt-1 max-w-56 text-xs text-muted">O texto é reduzido automaticamente se não couber.</p>
      </fieldset>

      <fieldset>
        <legend class="mb-2 text-sm font-semibold text-ink">Alinhamento</legend>
        <div class="flex gap-2">
          @for (a of aligns; track a.id) {
            <label [class]="chipClass" [title]="a.label">
              <input type="radio" name="img-align" class="sr-only" [checked]="prefs().align === a.id" (change)="set('align', a.id)" [attr.aria-label]="a.label" />
              <app-icon [name]="a.icon" [size]="18" />
            </label>
          }
        </div>
      </fieldset>
    </div>

    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Cor do texto</legend>
      <div class="flex flex-wrap gap-2">
        @for (c of colors; track c.id) {
          <label [class]="chipClass">
            <input type="radio" name="img-color" class="sr-only" [checked]="prefs().textColor === c.id" (change)="set('textColor', c.id)" />
            @if (c.value) {
              <span class="size-4 rounded-full border border-line" [style.background]="c.value" aria-hidden="true"></span>
            }
            {{ c.label }}
          </label>
        }
      </div>
    </fieldset>

    <fieldset class="mb-5">
      <legend class="mb-2 text-sm font-semibold text-ink">Elementos visuais</legend>
      <div class="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Símbolo no topo">
        @for (e of emblems; track e.id) {
          <label [class]="chipClass">
            <input type="radio" name="img-emblem" class="sr-only" [checked]="prefs().emblem === e.id" (change)="set('emblem', e.id)" />
            {{ e.label }}
          </label>
        }
      </div>
      <div class="grid grid-cols-2 gap-x-4 gap-y-1">
        @for (o of visualToggles; track o.key) {
          <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" class="size-5 accent-brand" [checked]="prefs()[o.key]" (change)="toggle(o.key)" />
            {{ o.label }}
          </label>
        }
      </div>
    </fieldset>

    <fieldset class="mb-2">
      <legend class="mb-2 text-sm font-semibold text-ink">Informações na imagem</legend>
      <div class="grid grid-cols-2 gap-x-4 gap-y-1">
        @for (o of infoToggles; track o.key) {
          <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" class="size-5 accent-brand" [checked]="prefs()[o.key]" (change)="toggle(o.key)" />
            {{ o.label }}
          </label>
        }
      </div>
      <label class="mt-2 block text-sm font-medium text-ink" for="img-signature">Assinatura (opcional)</label>
      <input
        id="img-signature"
        type="text"
        class="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink placeholder:text-muted"
        [maxLength]="signatureMax"
        placeholder="Ex.: @seuperfil ou seu nome"
        autocomplete="off"
        [value]="prefs().signature"
        (input)="set('signature', $any($event.target).value)"
        aria-describedby="img-signature-hint"
      />
      <p id="img-signature-hint" class="mt-1 text-xs text-muted">Até {{ signatureMax }} caracteres, no rodapé da imagem.</p>
    </fieldset>
  `,
  host: { class: 'block' },
})
export class ImageEditorControls {
  readonly prefs = model.required<ImagePreferences>();

  protected readonly formats = IMAGE_FORMATS;
  protected readonly backgrounds = IMAGE_BACKGROUNDS;
  protected readonly fonts = IMAGE_FONTS;
  protected readonly scales = TEXT_SCALES;
  protected readonly colors = TEXT_COLORS;
  protected readonly signatureMax = SIGNATURE_MAX;
  protected readonly aligns: readonly { id: ImageAlign; label: string; icon: IconName }[] = [
    { id: 'left', label: 'Alinhar à esquerda', icon: 'text-align-start' },
    { id: 'center', label: 'Centralizar', icon: 'text-align-center' },
    { id: 'right', label: 'Alinhar à direita', icon: 'text-align-end' },
  ];
  protected readonly emblems: readonly { id: ImageEmblem; label: string }[] = [
    { id: 'cross', label: 'Cruz' },
    { id: 'bible', label: 'Bíblia' },
    { id: 'none', label: 'Sem símbolo' },
  ];
  protected readonly visualToggles: readonly { key: BoolKey; label: string }[] = [
    { key: 'divider', label: 'Ornamento' },
    { key: 'frame', label: 'Moldura' },
    { key: 'light', label: 'Efeito de luz' },
    { key: 'texture', label: 'Textura suave' },
  ];
  protected readonly infoToggles: readonly { key: BoolKey; label: string }[] = [
    { key: 'showTranslation', label: 'Tradução' },
    { key: 'showAppName', label: 'Nome do app' },
    { key: 'showDate', label: 'Data' },
  ];

  protected readonly optionClass =
    'card flex cursor-pointer flex-col gap-0.5 p-3 transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus';
  protected readonly chipClass =
    'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm text-ink transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent/15 has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus';

  protected fontCss(family: string): string {
    return `"${family}", serif`;
  }

  protected swatch(b: ImageBackground): string {
    return b.colors.length === 1 ? b.colors[0] : `linear-gradient(170deg, ${b.colors.join(', ')})`;
  }

  protected set<K extends keyof ImagePreferences>(key: K, value: ImagePreferences[K]): void {
    this.prefs.update((p) => ({ ...p, [key]: value }));
  }

  protected toggle(key: BoolKey): void {
    this.prefs.update((p) => ({ ...p, [key]: !p[key] }));
  }
}
