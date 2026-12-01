import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  APP_THEMES,
  type AppTheme,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
} from '../../core/models/user-settings.model';
import { InstallService } from '../../core/services/install.service';
import { OfflineService } from '../../core/services/offline.service';
import { SettingsService } from '../../core/services/settings.service';
import { formatBytes, StorageService } from '../../core/services/storage.service';
import { PageHeader } from '../../shared/components/page-header';
import { AppIcon } from '../../shared/components/icon';
import { BackupSettings } from './backup-settings';
import { ReminderSettings } from './reminder-settings';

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
  imports: [ReactiveFormsModule, RouterLink, PageHeader, AppIcon, ReminderSettings, BackupSettings],
  template: `
    <app-page-header title="Ajustes" subtitle="Aparência, lembrete, backup e informações do aplicativo." />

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

    <app-reminder-settings class="mt-6" />
    <app-backup-settings class="mt-6" />

    <section class="card mt-6 space-y-2 p-5 text-sm" aria-labelledby="app-titulo">
      <h2 id="app-titulo" class="mb-2 font-semibold text-ink">Aplicativo</h2>
      <div class="flex flex-wrap items-center justify-between gap-2" data-testid="install-row">
        <span class="text-muted">Instalação</span>
        @if (install.installed()) {
          <span class="text-ink">Instalado neste aparelho</span>
        } @else if (install.canInstall()) {
          <button type="button" class="btn-primary min-h-9 px-3" (click)="installApp()" data-testid="install-app">
            <app-icon name="download" [size]="16" /> Instalar aplicativo
          </button>
        } @else if (install.platform === 'ios') {
          <span class="text-right text-ink">No Safari: Compartilhar → “Adicionar à Tela de Início”</span>
        } @else {
          <span class="text-right text-ink">No menu do navegador: “Instalar aplicativo”</span>
        }
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-muted">Atualizações</span>
        @if (offline.updateReady()) {
          <button type="button" class="btn-primary min-h-9 px-3" (click)="offline.applyUpdate()" data-testid="apply-update">
            <app-icon name="refresh-cw" [size]="16" /> Atualizar para a nova versão
          </button>
        } @else {
          <button type="button" class="btn-secondary min-h-9 px-3" (click)="checkUpdates()" [disabled]="!offline.online()" data-testid="check-updates">
            Verificar atualizações
          </button>
        }
      </div>
      @if (updateMessage()) {
        <p class="text-right text-muted" role="status" data-testid="update-message">{{ updateMessage() }}</p>
      }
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
      <p class="flex justify-between gap-4">
        <span class="text-muted">Uso offline</span>
        <a routerLink="/offline" class="font-semibold text-accent-ink underline-offset-4 hover:underline">Ver status</a>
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
  protected readonly install = inject(InstallService);
  protected readonly updateMessage = signal('');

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

  protected async checkUpdates(): Promise<void> {
    this.updateMessage.set('Procurando…');
    const found = await this.offline.checkForUpdate();
    this.updateMessage.set(found ? 'Nova versão baixada e pronta para usar.' : 'Você já está na versão mais recente.');
  }

  protected async installApp(): Promise<void> {
    const outcome = await this.install.install();
    if (outcome === 'accepted') this.updateMessage.set('Aplicativo instalado.');
  }

  protected storageUsage(): string {
    const e = this.storage.estimate();
    return e ? `${formatBytes(e.usage)} de ${formatBytes(e.quota)}` : '—';
  }
}
