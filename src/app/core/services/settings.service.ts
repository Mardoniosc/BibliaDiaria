import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Service, signal } from '@angular/core';

import { APP_DB } from '../db/app-db.token';
import { type AppTheme, sanitizeSettings, type UserSettings } from '../models/user-settings.model';

const THEME_STORAGE_KEY = 'bd-theme';
const THEME_COLORS: Record<AppTheme, string> = {
  light: '#1b2a4a',
  dark: '#0d1424',
  sepia: '#5c4519',
};

/**
 * Configurações do usuário.
 * Fonte de verdade: IndexedDB (tabela `settings`). O tema também é espelhado
 * no localStorage apenas para ser aplicado antes da primeira pintura.
 */
@Service()
export class SettingsService {
  private readonly db = inject(APP_DB);
  private readonly document = inject(DOCUMENT);

  private readonly state = signal<UserSettings>(sanitizeSettings(null, this.initialTheme()));
  private readonly loadedState = signal(false);

  readonly settings = this.state.asReadonly();
  readonly loaded = this.loadedState.asReadonly();
  readonly theme = computed(() => this.state().theme);
  readonly fontSize = computed(() => this.state().fontSize);
  readonly lineHeight = computed(() => this.state().lineHeight);

  /** Resolve quando as configurações persistidas foram carregadas. */
  readonly ready: Promise<void>;

  constructor() {
    effect(() => this.applyToDocument(this.state()));
    this.ready = this.load();
  }

  async update(patch: Partial<Omit<UserSettings, 'id'>>): Promise<void> {
    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    const next = sanitizeSettings({ ...this.state(), ...defined }, this.state().theme);
    this.state.set(next);
    await this.db.settings.put(next);
  }

  /** Relê as configurações do banco (ex.: após restaurar um backup). */
  reload(): Promise<void> {
    return this.load();
  }

  setTheme(theme: AppTheme): Promise<void> {
    return this.update({ theme });
  }

  private async load(): Promise<void> {
    try {
      const stored = await this.db.settings.get('user');
      if (stored) {
        this.state.set(sanitizeSettings(stored, this.state().theme));
      }
    } catch (error) {
      console.error('[Settings] Falha ao carregar configurações; usando padrões.', error);
    } finally {
      this.loadedState.set(true);
    }
  }

  /** Tema inicial: o já aplicado pelo script do index.html (localStorage ou preferência do sistema). */
  private initialTheme(): AppTheme {
    const attr = this.document.documentElement.getAttribute('data-theme');
    return attr === 'dark' || attr === 'sepia' ? attr : 'light';
  }

  private applyToDocument(s: UserSettings): void {
    const root = this.document.documentElement;
    root.setAttribute('data-theme', s.theme);
    root.style.setProperty('--reader-font-size', `${s.fontSize}px`);
    root.style.setProperty('--reader-line-height', String(s.lineHeight));
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[s.theme]);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, s.theme);
    } catch {
      // Armazenamento indisponível (ex.: modo privado): o tema segue valendo nesta sessão.
    }
  }
}
