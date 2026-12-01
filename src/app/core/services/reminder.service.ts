import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject, Service, signal, untracked } from '@angular/core';

import { APP_DB } from '../db/app-db.token';
import { META_KEYS } from '../models/meta.model';
import {
  buildReminderIcs,
  isReminderDue,
  msUntilNext,
  REMINDER_BODY,
  REMINDER_TITLE,
} from '../reminder/reminder-logic';
import { CLOCK } from '../utils/clock';
import { localDateKey } from '../utils/date-local';
import { newId } from '../utils/id';
import { ReadingHistoryService } from './reading-history.service';
import { SettingsService } from './settings.service';

export type NotificationPermissionState = NotificationPermission | 'unsupported';
export type BackgroundReminderState = 'unsupported' | 'unavailable' | 'registered' | 'off';

const PERIODIC_TAG = 'leitura-diaria';
const PERIODIC_INTERVAL = 12 * 60 * 60 * 1000;

interface PeriodicSyncManager {
  register(tag: string, options: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
  getTags(): Promise<string[]>;
}

/**
 * Lembrete diário, com as alternativas mais confiáveis de uma PWA sem backend:
 *  1. app aberto: agenda para o horário escolhido; com a aba visível mostra um
 *     aviso na tela inicial, com a aba em segundo plano mostra a notificação;
 *  2. Periodic Background Sync (Chrome/Edge com o app instalado): o navegador
 *     acorda o Service Worker algumas vezes por dia — sem horário exato;
 *  3. arquivo de calendário (.ics) com alarme diário (a opção confiável no iOS).
 */
@Service()
export class ReminderService {
  private readonly db = inject(APP_DB);
  private readonly settings = inject(SettingsService);
  private readonly history = inject(ReadingHistoryService);
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);

  private readonly permissionState = signal<NotificationPermissionState>(this.readPermission());
  private readonly backgroundState = signal<BackgroundReminderState>('off');
  private readonly dueState = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly permission = this.permissionState.asReadonly();
  readonly background = this.backgroundState.asReadonly();
  /** O horário do lembrete chegou e ainda não houve leitura hoje (aviso na tela inicial). */
  readonly due = this.dueState.asReadonly();

  constructor() {
    effect(() => {
      const { notificationEnabled, notificationTime } = this.settings.settings();
      const loaded = this.settings.loaded();
      if (!loaded) return;
      untracked(() => {
        this.schedule(notificationEnabled, notificationTime);
        void this.check();
        void this.syncBackground(notificationEnabled);
      });
    });
    // Leu algo: o aviso some.
    effect(() => {
      this.history.changes();
      untracked(() => void this.check());
    });
    const onVisible = () => this.document.visibilityState === 'visible' && void this.check();
    this.document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisible);
      if (this.timer) clearTimeout(this.timer);
    });
  }

  private readPermission(): NotificationPermissionState {
    return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
  }

  /** Ativa o lembrete, pedindo permissão para notificações (o aviso na tela funciona sem ela). */
  async enable(time?: string): Promise<void> {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Navegadores antigos: segue sem notificação do sistema.
      }
    }
    this.permissionState.set(this.readPermission());
    await this.settings.update({ notificationEnabled: true, ...(time ? { notificationTime: time } : {}) });
  }

  async disable(): Promise<void> {
    await this.settings.update({ notificationEnabled: false });
  }

  async setTime(time: string): Promise<void> {
    await this.settings.update({ notificationTime: time });
    // Novo horário: permite lembrar de novo hoje, se for o caso.
    await this.db.meta.delete(META_KEYS.lastReminder);
    await this.check();
  }

  private queue: Promise<unknown> = Promise.resolve();

  /**
   * Verifica agora se o lembrete deve aparecer. As verificações rodam uma de
   * cada vez: chamadas simultâneas (mudança de ajuste, leitura, timer) nunca
   * mostram o lembrete duas vezes no mesmo dia.
   */
  check(): Promise<'shown' | 'banner' | 'skip'> {
    const run = this.queue.then(() => this.runCheck());
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async runCheck(): Promise<'shown' | 'banner' | 'skip'> {
    const s = this.settings.settings();
    const now = new Date(this.clock());
    const today = localDateKey(now);
    const [readToday, last] = await Promise.all([
      this.db.reading_history.where('date').equals(today).count().then((n) => n > 0),
      this.db.meta.get(META_KEYS.lastReminder).then((r) => (typeof r?.value === 'string' ? r.value : null)),
    ]);
    const timeReached = isReminderDue({ enabled: s.notificationEnabled, time: s.notificationTime, readToday, lastReminder: null }, now, today);
    // O aviso na tela fica visível até a leitura, mesmo que a notificação já tenha sido mostrada.
    this.dueState.set(timeReached);
    if (!isReminderDue({ enabled: s.notificationEnabled, time: s.notificationTime, readToday, lastReminder: last }, now, today)) {
      return 'skip';
    }
    const hidden = this.document.visibilityState === 'hidden';
    let result: 'shown' | 'banner' = 'banner';
    if (hidden && this.readPermission() === 'granted') {
      result = (await this.showNotification()) ? 'shown' : 'banner';
    }
    await this.db.meta.put({ key: META_KEYS.lastReminder, value: today });
    return result;
  }

  /** Mostra uma notificação de teste agora. */
  async test(): Promise<boolean> {
    this.permissionState.set(this.readPermission());
    if (this.readPermission() !== 'granted') return false;
    return this.showNotification();
  }

  private async showNotification(): Promise<boolean> {
    const options: NotificationOptions = {
      body: REMINDER_BODY,
      icon: 'icons/icon-192x192.png',
      badge: 'icons/icon-96x96.png',
      tag: PERIODIC_TAG,
      lang: 'pt-BR',
      data: { url: './diaria' },
    };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.showNotification(REMINDER_TITLE, options);
        return true;
      }
      new Notification(REMINDER_TITLE, options);
      return true;
    } catch {
      return false;
    }
  }

  private schedule(enabled: boolean, time: string): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!enabled) {
      this.dueState.set(false);
      return;
    }
    // Limite do setTimeout (~24,8 dias) não é problema: no máximo 24 h.
    this.timer = setTimeout(() => {
      void this.check().finally(() => this.schedule(this.settings.settings().notificationEnabled, this.settings.settings().notificationTime));
    }, msUntilNext(time, new Date(this.clock())) + 1000);
  }

  /** Registra (ou remove) o lembrete em segundo plano, quando o navegador oferece. */
  private async syncBackground(enabled: boolean): Promise<void> {
    try {
      const reg = await (navigator.serviceWorker?.getRegistration() ?? Promise.resolve(undefined));
      const periodic = (reg as (ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager }) | undefined)?.periodicSync;
      if (!reg || !periodic) {
        this.backgroundState.set('unsupported');
        return;
      }
      if (!enabled) {
        await periodic.unregister(PERIODIC_TAG).catch(() => undefined);
        this.backgroundState.set('off');
        return;
      }
      const status = await navigator.permissions
        .query({ name: 'periodic-background-sync' as PermissionName })
        .catch(() => null);
      if (status?.state !== 'granted') {
        this.backgroundState.set('unavailable');
        return;
      }
      await periodic.register(PERIODIC_TAG, { minInterval: PERIODIC_INTERVAL });
      this.backgroundState.set('registered');
    } catch {
      this.backgroundState.set('unavailable');
    }
  }

  /** Arquivo .ics com o lembrete diário para importar no calendário. */
  calendarFile(): File {
    const ics = buildReminderIcs({
      time: this.settings.settings().notificationTime,
      appUrl: new URL('diaria', this.document.baseURI).href,
      now: new Date(this.clock()),
      uid: `leitura-diaria-${newId()}@biblia-diaria`,
    });
    return new File([ics], 'leitura-diaria.ics', { type: 'text/calendar;charset=utf-8' });
  }
}
