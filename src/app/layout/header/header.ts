import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideMoon, LucideRefreshCw, LucideSearch, LucideSun, LucideSunset, LucideWifiOff } from '@lucide/angular';

import { type AppTheme } from '../../core/models/user-settings.model';
import { OfflineService } from '../../core/services/offline.service';
import { SettingsService } from '../../core/services/settings.service';
import { AppLogo } from '../../shared/components/app-logo';

const NEXT_THEME: Record<AppTheme, AppTheme> = { light: 'dark', dark: 'sepia', sepia: 'light' };
const THEME_LABEL: Record<AppTheme, string> = { light: 'claro', dark: 'escuro', sepia: 'sépia' };

/** Cabeçalho superior com marca (mobile), status offline, busca e tema. */
@Component({
  selector: 'app-header',
  imports: [RouterLink, AppLogo, LucideDynamicIcon, LucideSearch, LucideWifiOff, LucideRefreshCw],
  template: `
    <header
      class="sticky top-0 z-30 border-b border-line bg-canvas/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-canvas/75"
    >
      <div class="mx-auto flex h-14 w-full max-w-4xl items-center gap-2 px-4 lg:px-8">
        <a routerLink="/" class="flex items-center gap-2 lg:hidden" aria-label="Bíblia Diária — início">
          <app-logo [size]="30" />
          <span class="font-display text-xl font-semibold text-ink">Bíblia Diária</span>
        </a>

        <div class="ml-auto flex items-center gap-1">
          @if (!offline.online()) {
            <span
              class="mr-1 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-ink"
              role="status"
            >
              <svg lucideWifiOff [size]="14"></svg>
              Offline
            </span>
          }
          @if (offline.updateReady()) {
            <button type="button" class="btn-secondary mr-1 min-h-9 px-3 text-xs" (click)="offline.applyUpdate()">
              <svg lucideRefreshCw [size]="14"></svg>
              Atualizar app
            </button>
          }
          <a routerLink="/busca" class="icon-btn" aria-label="Buscar na Bíblia">
            <svg lucideSearch [size]="20"></svg>
          </a>
          <button
            type="button"
            class="icon-btn"
            (click)="cycleTheme()"
            [attr.aria-label]="themeButtonLabel()"
            [title]="themeButtonLabel()"
          >
            <svg [lucideIcon]="themeIcon()" [size]="20"></svg>
          </button>
        </div>
      </div>
    </header>
  `,
})
export class Header {
  protected readonly offline = inject(OfflineService);
  private readonly settings = inject(SettingsService);

  protected readonly themeIcon = computed(() => {
    const t = this.settings.theme();
    return t === 'light' ? LucideSun : t === 'dark' ? LucideMoon : LucideSunset;
  });

  protected readonly themeButtonLabel = computed(() => {
    const t = this.settings.theme();
    return `Tema ${THEME_LABEL[t]}. Mudar para ${THEME_LABEL[NEXT_THEME[t]]}`;
  });

  protected cycleTheme(): void {
    void this.settings.setTheme(NEXT_THEME[this.settings.theme()]);
  }
}
