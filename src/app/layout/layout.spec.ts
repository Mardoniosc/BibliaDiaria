import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, disposeTestDb, testProviders } from '../../testing/test-providers';
import { routes } from '../app.routes';
import type { AppDb } from '../core/db/app-db';
import { SettingsService } from '../core/services/settings.service';
import { PRIMARY_NAV, SECONDARY_NAV } from './navigation';

describe('Layout e rotas', () => {
  let db: AppDb;

  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    db = createTestDb();
    TestBed.configureTestingModule({ providers: testProviders(db, routes) });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('navegação inferior tem os 5 destinos principais na ordem pedida', async () => {
    const harness = await RouterTestingHarness.create('/');
    const nav = harness.routeNativeElement?.ownerDocument.querySelector('app-bottom-navigation nav');
    const labels = Array.from(nav?.querySelectorAll('a') ?? []).map((a) => a.textContent?.trim());
    expect(labels).toEqual(['Início', 'Bíblia', 'Aleatório', 'Favoritos', 'Ajustes']);
  });

  it('marca o item ativo com aria-current', async () => {
    const harness = await RouterTestingHarness.create('/favoritos');
    const doc = harness.routeNativeElement!.ownerDocument;
    const active = doc.querySelector('app-bottom-navigation a[aria-current="page"]');
    expect(active?.textContent?.trim()).toBe('Favoritos');
  });

  it('todas as rotas da navegação carregam sua página (lazy)', async () => {
    const harness = await RouterTestingHarness.create();
    for (const item of [...PRIMARY_NAV, ...SECONDARY_NAV]) {
      await harness.navigateByUrl(item.path);
      const h1 = harness.routeNativeElement?.ownerDocument.querySelector('main h1');
      expect(h1?.textContent?.trim().length, `rota ${item.path}`).toBeGreaterThan(0);
    }
    for (const extra of ['/imagem', '/offline', '/biblia/jo/3', '/rota-inexistente']) {
      await harness.navigateByUrl(extra);
      expect(harness.routeNativeElement?.ownerDocument.querySelector('main h1'), `rota ${extra}`).toBeTruthy();
    }
    expect(TestBed.inject(Router).url).toBe('/rota-inexistente');
  });

  it('botão de tema do cabeçalho alterna claro → escuro → sépia', async () => {
    const harness = await RouterTestingHarness.create('/');
    const settings = TestBed.inject(SettingsService);
    await settings.ready;
    const button = harness.routeNativeElement!.ownerDocument.querySelector<HTMLButtonElement>(
      'app-header button[aria-label^="Tema"]',
    )!;
    button.click();
    await harness.fixture.whenStable();
    expect(settings.theme()).toBe('dark');
    button.click();
    await harness.fixture.whenStable();
    expect(settings.theme()).toBe('sepia');
  });

  it('página de ajustes altera o tamanho da fonte', async () => {
    const harness = await RouterTestingHarness.create('/ajustes');
    const settings = TestBed.inject(SettingsService);
    await settings.ready;
    const range = harness.routeNativeElement!.ownerDocument.querySelector<HTMLInputElement>('#fontSize')!;
    range.value = '25';
    range.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(settings.fontSize()).toBe(25);
    expect((await db.settings.get('user'))?.fontSize).toBe(25);
  });
});
