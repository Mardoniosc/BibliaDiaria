import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import type { AppDb } from '../db/app-db';
import { SettingsService } from './settings.service';
import type { UserSettings } from '../models/user-settings.model';

describe('SettingsService', () => {
  let db: AppDb;

  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    db = createTestDb();
    TestBed.configureTestingModule({ providers: testProviders(db) });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('inicia com os padrões quando não há nada salvo', async () => {
    const service = TestBed.inject(SettingsService);
    await service.ready;
    expect(service.loaded()).toBe(true);
    expect(service.theme()).toBe('light');
    expect(service.fontSize()).toBe(19);
  });

  it('persiste alterações no IndexedDB e aplica no documento', async () => {
    const service = TestBed.inject(SettingsService);
    await service.ready;
    await service.update({ theme: 'sepia', fontSize: 24, lineHeight: 2 });
    TestBed.tick();

    const stored = await db.settings.get('user');
    expect(stored?.theme).toBe('sepia');
    expect(stored?.fontSize).toBe(24);

    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('sepia');
    expect(root.style.getPropertyValue('--reader-font-size')).toBe('24px');
    expect(root.style.getPropertyValue('--reader-line-height')).toBe('2');
    expect(localStorage.getItem('bd-theme')).toBe('sepia');
  });

  it('ignora campos indefinidos e valores fora do intervalo', async () => {
    const service = TestBed.inject(SettingsService);
    await service.ready;
    await service.update({ fontSize: 22 });
    await service.update({ fontSize: undefined, lineHeight: 9 });
    expect(service.fontSize()).toBe(22);
    expect(service.lineHeight()).toBe(2.2);
  });

  it('carrega as configurações salvas ao iniciar (inclusive no formato anterior ao G5)', async () => {
    // Registro gravado antes do G5: sem as novas opções do gerador de imagens.
    await db.settings.put({
      id: 'user',
      theme: 'dark',
      fontSize: 26,
      lineHeight: 1.9,
      notificationEnabled: true,
      notificationTime: '06:30',
      imagePreferences: {
        format: 'feed',
        background: 'gradient-gold',
        font: 'lora',
        align: 'left',
        showAppName: false,
        showDate: true,
        signature: 'Maria',
      },
    } as unknown as UserSettings);
    const service = TestBed.inject(SettingsService);
    await service.ready;
    expect(service.theme()).toBe('dark');
    expect(service.settings().notificationTime).toBe('06:30');
    expect(service.settings().imagePreferences).toMatchObject({
      signature: 'Maria',
      background: 'gradient-gold',
      textScale: 'md',
      emblem: 'cross',
      showTranslation: true,
    });
  });
});
