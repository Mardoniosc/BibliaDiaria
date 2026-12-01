import { TestBed } from '@angular/core/testing';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import type { AppDb } from '../db/app-db';
import { META_KEYS } from '../models/meta.model';
import { CLOCK } from '../utils/clock';
import { OfflineService } from './offline.service';
import { ReadingHistoryService } from './reading-history.service';
import { ReminderService } from './reminder.service';
import { SettingsService } from './settings.service';

describe('OfflineService: atualizações do app', () => {
  const versionUpdates = new Subject<VersionEvent>();
  const unrecoverable = new Subject<{ type: 'UNRECOVERABLE_STATE'; reason: string }>();
  const swUpdate = {
    isEnabled: true,
    versionUpdates,
    unrecoverable,
    checkForUpdate: vi.fn().mockResolvedValue(false),
    activateUpdate: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    swUpdate.checkForUpdate.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: swUpdate }] });
  });
  afterEach(() => TestBed.resetTestingModule());

  it('procura nova versão ao iniciar e avisa quando ela está pronta', async () => {
    const offline = TestBed.inject(OfflineService);
    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(1);
    expect(offline.updateReady()).toBe(false);
    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    expect(offline.updateReady()).toBe(false);
    versionUpdates.next({ type: 'VERSION_READY', currentVersion: { hash: 'a' }, latestVersion: { hash: 'b' } });
    expect(offline.updateReady()).toBe(true);
    swUpdate.checkForUpdate.mockResolvedValueOnce(true);
    expect(await offline.checkForUpdate()).toBe(true);
  });

  it('confere o app shell no cache também quando publicado numa subpasta (base href)', async () => {
    const base = document.createElement('base');
    base.href = '/biblia-diaria/';
    document.head.prepend(base);
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      assetGroups: [{ installMode: 'prefetch', urls: ['/biblia-diaria/main.js', '/biblia-diaria/index.html'] }, { installMode: 'lazy', urls: ['/biblia-diaria/x.png'] }],
    }))));
    vi.stubGlobal('caches', { match: vi.fn(async (url: string) => (asked.push(url), url.endsWith('/biblia-diaria/main.js') ? new Response('') : undefined)) });
    try {
      const result = await TestBed.inject(OfflineService).checkAppShellCached();
      expect(result).toEqual({ cached: 1, total: 2 });
      expect(asked).toEqual([new URL('/biblia-diaria/main.js', location.href).href, new URL('/biblia-diaria/index.html', location.href).href]);
    } finally {
      base.remove();
      vi.unstubAllGlobals();
    }
  });

  it('estado irrecuperável também oferece recarregar', () => {
    const offline = TestBed.inject(OfflineService);
    unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'arquivos removidos' });
    expect(offline.updateReady()).toBe(true);
  });
});

describe('ReminderService', () => {
  let db: AppDb;
  let now = new Date(2026, 11, 10, 8, 0).getTime();
  const shown: string[] = [];

  class FakeNotification {
    static permission: NotificationPermission = 'granted';
    static requestPermission = vi.fn(async () => FakeNotification.permission);
    constructor(title: string, options?: NotificationOptions) {
      shown.push(`${title}: ${options?.body}`);
    }
  }

  beforeEach(async () => {
    vi.stubGlobal('Notification', FakeNotification);
    shown.length = 0;
    now = new Date(2026, 11, 10, 8, 0).getTime();
    db = createTestDb();
    TestBed.configureTestingModule({ providers: [...testProviders(db), { provide: CLOCK, useValue: () => now }] });
    await TestBed.inject(SettingsService).ready;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  const setVisibility = (state: DocumentVisibilityState) =>
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });

  it('no horário e sem leitura: aviso na tela (app visível), uma vez por dia', async () => {
    setVisibility('visible');
    const reminder = TestBed.inject(ReminderService);
    expect(await reminder.check()).toBe('skip'); // desativado
    await reminder.enable('07:00');
    expect(reminder.permission()).toBe('granted');
    expect(await reminder.check()).toBe('skip'); // já marcado ao ativar
    expect(reminder.due()).toBe(true);
    expect((await db.meta.get(META_KEYS.lastReminder))?.value).toBe('2026-12-10');
    expect(shown).toEqual([]);

    // Leu: o aviso some.
    await TestBed.inject(ReadingHistoryService).record({ bookId: 'jo', chapter: 3 }, 'manual');
    await reminder.check();
    expect(reminder.due()).toBe(false);
  });

  it('com o app em segundo plano e permissão: mostra a notificação do sistema', async () => {
    setVisibility('hidden');
    const reminder = TestBed.inject(ReminderService);
    // Várias verificações ao mesmo tempo (ajuste salvo, timer, chamada direta): uma só notificação.
    await TestBed.inject(SettingsService).update({ notificationEnabled: true, notificationTime: '07:00' });
    const results = await Promise.all([reminder.check(), reminder.check(), reminder.check()]);
    expect(results.filter((r) => r === 'shown').length).toBeLessThanOrEqual(1);
    await reminder.check();
    expect(shown).toEqual(['Bíblia Diária: Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé.']);
    expect(await reminder.check()).toBe('skip');
    // No dia seguinte, lembra de novo.
    now = new Date(2026, 11, 11, 9, 0).getTime();
    expect(await reminder.check()).toBe('shown');
    expect(shown).toHaveLength(2);
    setVisibility('visible');
  });

  it('antes do horário não lembra; mudar o horário permite lembrar de novo hoje', async () => {
    setVisibility('visible');
    const reminder = TestBed.inject(ReminderService);
    await reminder.enable('09:00');
    expect(await reminder.check()).toBe('skip');
    expect(reminder.due()).toBe(false);
    await reminder.setTime('07:45');
    expect(reminder.due()).toBe(true);
  });

  it('gera o arquivo de calendário com o horário escolhido', async () => {
    const reminder = TestBed.inject(ReminderService);
    await reminder.enable('06:15');
    const file = reminder.calendarFile();
    expect(file.name).toBe('leitura-diaria.ics');
    expect(await file.text()).toContain('DTSTART:20261211T061500');
  });
});
