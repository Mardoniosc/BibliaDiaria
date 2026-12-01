import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildDataset, createFakeFetch, TEST_BASE_URL } from '../../testing/bible-fixtures';
import { createTestDb, disposeTestDb, testProviders } from '../../testing/test-providers';
import { routes } from '../app.routes';
import type { AppDb } from '../core/db/app-db';
import { BIBLE_FETCH, BIBLE_USE_WORKER, BibleInstallService } from '../core/services/bible-install.service';
import { READ_DWELL_MS } from '../core/services/reading-history.service';
import { CLOCK } from '../core/utils/clock';

const NOW = new Date(2026, 11, 1, 9, 30).getTime();
const TODAY = '2026-12-01';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Telas de leitura (G4)', () => {
  let db: AppDb;

  beforeEach(async () => {
    db = createTestDb();
    const fake = createFakeFetch(await buildDataset());
    TestBed.configureTestingModule({
      providers: [
        ...testProviders(db, routes),
        { provide: BIBLE_FETCH, useValue: fake.fn },
        { provide: BIBLE_USE_WORKER, useValue: false },
        { provide: CLOCK, useValue: () => NOW },
        { provide: READ_DWELL_MS, useValue: 20 },
      ],
    });
    const install = TestBed.inject(BibleInstallService);
    Object.defineProperty(install, 'baseUrl', { get: () => TEST_BASE_URL });
    await install.init();
    // Os dados de teste não têm os livros da programação real: fixa a leitura de hoje.
    await db.daily_readings.put({ date: TODAY, ref: { bookId: 'ab', chapter: 1, verseStart: 1, verseEnd: 2 }, planVersion: 1 });
  });

  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  async function settle(harness: RouterTestingHarness, ms = 30): Promise<HTMLElement> {
    for (let k = 0; k < 4; k++) {
      await sleep(ms);
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
    return harness.routeNativeElement!;
  }

  it('leitura do dia: mostra a passagem gravada e registra no histórico', async () => {
    const harness = await RouterTestingHarness.create('/diaria');
    const el = await settle(harness);
    expect(el.querySelector('[data-testid="daily-ref"]')?.textContent?.trim()).toBe('Abdias 1:1-2');
    expect(el.querySelector('[data-testid="passage-text"]')?.textContent).toContain('Abdias um.');
    expect(el.querySelector('[data-testid="daily-recorded"]')).toBeTruthy();
    const records = await db.reading_history.toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ date: TODAY, bookId: 'ab', verseStart: 1, verseEnd: 2, readingType: 'daily' });
    const link = el.querySelector<HTMLAnchorElement>('[data-testid="open-in-reader"]')!;
    expect(link.getAttribute('href')).toBe('/biblia/ab/1?v=1-2&origem=diaria');
  });

  it('sorteio: mantém o modo na URL, mostra a passagem e registra como aleatória', async () => {
    const harness = await RouterTestingHarness.create('/aleatorio?modo=capitulo');
    let el = await settle(harness);
    const checked = el.querySelector<HTMLInputElement>('input[name="modo"]:checked');
    expect(checked?.value).toBe('capitulo');
    el.querySelector<HTMLButtonElement>('[data-testid="draw"]')!.click();
    el = await settle(harness, 50);
    const url = TestBed.inject(Router).url;
    expect(url).toMatch(/^\/aleatorio\?modo=capitulo&p=(rt\.[12]|ab\.1|fm\.1)$/);
    expect(el.querySelector('[data-testid="random-ref"]')?.textContent?.trim()).toMatch(/^(Rute [12]|Abdias 1|Filêmon 1)$/);
    expect(el.querySelector('[data-testid="draw"]')?.textContent).toContain('Sortear outra passagem');
    expect((await db.reading_history.toArray())[0]?.readingType).toBe('random');
  });

  it('sorteio: abre uma passagem compartilhada pela URL', async () => {
    const harness = await RouterTestingHarness.create('/aleatorio?p=rt.2.3');
    const el = await settle(harness);
    expect(el.querySelector('[data-testid="random-ref"]')?.textContent?.trim()).toBe('Rute 2:3');
    expect(el.querySelector('[data-testid="passage-text"]')?.textContent).toContain('Rute dois tres');
  });

  it('histórico e painel: sequência, contadores e últimas leituras', async () => {
    const base = { chapter: 1, timestamp: NOW, readingType: 'manual' as const };
    await db.reading_history.bulkAdd([
      { id: 'a', date: '2026-11-29', bookId: 'rt', ...base, timestamp: NOW - 2 * 86_400_000 },
      { id: 'b', date: '2026-11-30', bookId: 'ab', ...base, timestamp: NOW - 86_400_000 },
      { id: 'c', date: '2026-11-30', bookId: 'fm', ...base, timestamp: NOW - 86_000_000 },
    ]);
    const harness = await RouterTestingHarness.create('/historico');
    let el = await settle(harness);
    expect(el.querySelector('[data-testid="stat-streak"]')?.textContent?.trim()).toBe('2');
    expect(el.querySelector('[data-testid="stat-days"]')?.textContent?.trim()).toBe('2');
    expect(el.querySelector('[data-testid="stat-readings"]')?.textContent?.trim()).toBe('3');
    const days = el.querySelectorAll('[data-testid="history-day"]');
    expect(days).toHaveLength(2);
    expect(days[0].textContent).toContain('Filêmon 1');
    expect(el.textContent).toContain('Ontem');
    expect(el.textContent).toContain('Leia hoje para manter sua sequência de 2 dias.');

    await harness.navigateByUrl('/');
    el = await settle(harness);
    expect(el.querySelector('[data-testid="daily-card-ref"]')?.textContent?.trim()).toBe('Abdias 1:1-2');
    expect(el.querySelectorAll('[data-testid="recent-readings"] li')).toHaveLength(3);
  });

  it('leitor: registra a leitura como "escolhida" ou com a origem informada', async () => {
    const harness = await RouterTestingHarness.create('/biblia/rt/2?origem=aleatoria');
    await settle(harness);
    await harness.navigateByUrl('/biblia/ab/1?v=2-3');
    await settle(harness);
    const records = await db.reading_history.orderBy('timestamp').toArray();
    expect(records.map((r) => [r.bookId, r.chapter, r.verseStart, r.readingType])).toEqual(
      expect.arrayContaining([
        ['rt', 2, undefined, 'random'],
        ['ab', 1, 2, 'manual'],
      ]),
    );
  });
});
