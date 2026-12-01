import { Component, effect, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

import {
  APP_THEMES,
  type AppTheme,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
} from '../../core/models/user-settings.model';
import { OfflineService } from '../../core/services/offline.service';
import { SettingsService } from '../../core/services/settings.service';
import { formatBytes, StorageService } from '../../core/services/storage.service';
import { PageHeader } from '../../shared/components/page-header';
import { AppIcon } from '../../shared/components/icon';

const THEME_INFO: Record<AppTheme, { label: string; swatch: string; ink: string }> = {
  light: { label: 'Claro', swatch: '#faf7f0', ink: '#1b2233' },
  dark: { label: 'Escuro', swatch: '#0d1424', ink: '#ece6d8' },
  sepia: { label: 'Sépia', swatch: '#f4ecd8', ink: '#3b2f20' },
};

const SW_LABEL = {
  unsupported: 'Não suportado neste navegador',
  disabled: 'Desativado (modo de desenvolvimento)',
  installing: 'Instalando…',
  active: 'Ativo',
} as const;

@Component({
  selector: 'app-settings-page',
  imports: [ReactiveFormsModule, PageHeader, AppIcon],
  template: `
    <app-page-header title="Ajustes" subtitle="Aparência da leitura e informações do aplicativo." />

    <form [formGroup]="form" class="space-y-6" (submit)="$event.preventDefault()">
      <fieldset class="card p-5">
        <legend class="sr-only">Tema</legend>
        <h2 class="mb-3 font-semibold text-ink" aria-hidden="true">Tema</h2>
        <div class="grid grid-cols-3 gap-3">
          @for (t of themes; track t) {
            <label
              class="relative flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 p-3 text-sm font-medium transition-colors has-[:checked]:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
              [class.border-line]="form.controls.theme.value !== t"
            >
              <input type="radio" class="sr-only" formControlName="theme" [value]="t" name="theme" />
              <span
                class="flex h-12 w-full items-center justify-center rounded-lg border border-line font-serif text-lg"
                [style.background]="themeInfo[t].swatch"
                [style.color]="themeInfo[t].ink"
                aria-hidden="true"
                >Aa</span
              >
              <span class="flex items-center gap-1 text-ink">
                @if (form.controls.theme.value === t) {
                  <app-icon name="check" [size]="14" />
                }
                {{ themeInfo[t].label }}
              </span>
            </label>
          }
        </div>
      </fieldset>

      <section class="card space-y-5 p-5" aria-labelledby="leitura-titulo">
        <h2 id="leitura-titulo" class="font-semibold text-ink">Leitura</h2>
        <div>
          <label for="fontSize" class="flex justify-between text-sm font-medium text-ink">
            Tamanho da fonte <span class="text-muted">{{ form.controls.fontSize.value }} px</span>
          </label>
          <input
            id="fontSize"
            type="range"
            formControlName="fontSize"
            [min]="fontRange.min"
            [max]="fontRange.max"
            [step]="fontRange.step"
            class="mt-2 w-full accent-[var(--app-accent)]"
          />
        </div>
        <div>
          <label for="lineHeight" class="flex justify-between text-sm font-medium text-ink">
            Espaçamento entre linhas <span class="text-muted">{{ form.controls.lineHeight.value }}</span>
          </label>
          <input
            id="lineHeight"
            type="range"
            formControlName="lineHeight"
            [min]="lineRange.min"
            [max]="lineRange.max"
            [step]="lineRange.step"
            class="mt-2 w-full accent-[var(--app-accent)]"
          />
        </div>
        <div class="rounded-xl bg-surface-2 p-4" aria-label="Pré-visualização da leitura">
          <p class="font-serif text-ink" style="font-size: var(--reader-font-size); line-height: var(--reader-line-height)">
            <sup class="mr-1 font-sans text-xs font-semibold text-accent-ink">1</sup>No princípio criou Deus o céu e a
            terra.
          </p>
          <p class="mt-2 text-xs text-muted">Gênesis 1:1</p>
        </div>
      </section>
    </form>

    <section class="card mt-6 space-y-2 p-5 text-sm" aria-labelledby="app-titulo">
      <h2 id="app-titulo" class="mb-2 font-semibold text-ink">Aplicativo</h2>
      <p class="flex justify-between gap-4">
        <span class="text-muted">Service Worker</span>
        <span class="text-ink" data-testid="sw-status">{{ swLabel[offline.serviceWorker()] }}</span>
      </p>
      <p class="flex justify-between gap-4">
        <span class="text-muted">Conexão</span>
        <span class="text-ink">{{ offline.online() ? 'Online' : 'Offline' }}</span>
      </p>
      <p class="flex justify-between gap-4">
        <span class="text-muted">Armazenamento usado</span>
        <span class="text-ink">{{ storageUsage() }}</span>
      </p>
      <p class="flex justify-between gap-4">
        <span class="text-muted">Armazenamento persistente</span>
        <span class="text-ink">{{
          storage.persisted() === null ? 'Desconhecido' : storage.persisted() ? 'Concedido' : 'Não concedido'
        }}</span>
      </p>
      <p class="pt-3 text-xs text-muted">
        Texto bíblico: tradução do Pe. Manuel de Matos Soares (1956). Seus dados ficam somente neste dispositivo.
      </p>
    </section>
  `,
})
export class SettingsPage implements OnInit {
  private readonly settings = inject(SettingsService);
  protected readonly storage = inject(StorageService);
  protected readonly offline = inject(OfflineService);

  protected readonly themes = APP_THEMES;
  protected readonly themeInfo = THEME_INFO;
  protected readonly swLabel = SW_LABEL;
  protected readonly fontRange = FONT_SIZE_RANGE;
  protected readonly lineRange = LINE_HEIGHT_RANGE;

  protected readonly form = inject(NonNullableFormBuilder).group({
    theme: this.settings.theme() as AppTheme,
    fontSize: this.settings.fontSize(),
    lineHeight: this.settings.lineHeight(),
  });

  constructor() {
    // Mantém o formulário sincronizado com o estado (ex.: tema alterado pelo cabeçalho).
    effect(() => {
      const s = this.settings.settings();
      this.form.patchValue({ theme: s.theme, fontSize: s.fontSize, lineHeight: s.lineHeight }, { emitEvent: false });
    });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => {
      void this.settings.update({
        theme: v.theme,
        fontSize: v.fontSize === undefined ? undefined : Number(v.fontSize),
        lineHeight: v.lineHeight === undefined ? undefined : Number(v.lineHeight),
      });
    });
  }

  ngOnInit(): void {
    void this.storage.refresh();
  }

  protected storageUsage(): string {
    const e = this.storage.estimate();
    return e ? `${formatBytes(e.usage)} de ${formatBytes(e.quota)}` : '—';
  }
}
