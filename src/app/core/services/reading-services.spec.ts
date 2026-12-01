import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildDataset, createFakeFetch, type FixtureBook, TEST_BASE_URL } from '../../../testing/bible-fixtures';
import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import { installBible } from '../bible/bible-importer';
import { isCompletePassage } from '../bible/passage-rules';
import { getCatalogBook } from '../data/book-catalog';
import { DAILY_PLAN, DAILY_PLAN_VERSION } from '../data/daily-plan';
import type { AppDb } from '../db/app-db';
import type { PassageRef } from '../models/passage-ref.model';
import { CLOCK, RANDOM_SOURCE } from '../utils/clock';
import { parseCompactRef } from '../utils/compact-ref';
import { addDays } from '../utils/date-local';
import { refToSlug } from '../utils/passage-format';
import { dailyPlanIndex, dailyPlanRef, DailyReadingService } from './daily-reading.service';
import { pickFromChapter, RandomPassageService, RECENT_RANDOM_LIMIT } from './random-passage.service';
import { computeStats, READ_DWELL_MS, ReadingHistoryService } from './reading-history.service';

/** Gerador pseudoaleatório determinístico (mulberry32) para testes estáveis. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Horário local fixo: 1º de dezembro de 2026, 9h. */
const NOW = new Date(2026, 11, 1, 9, 0, 0).getTime();
const TODAY = '2026-12-01';

/** Capítulo sintético com frases que ocupam vários versículos. */
const SENTENCES: [number, string][] = [
  [1, 'Primeira frase completa.'],
  [2, 'Segunda frase que continua,'],
  [3, 'e termina aqui.'],
  [4, 'Ele disse: "Uma fala aberta.'],
  [5, 'Que termina depois."'],
  [6, 'Sexta frase completa!'],
  [8, 'Oitava, depois de uma lacuna, termina?'],
  [9, 'Nona sem ponto final'],
];
const asVerses = (rows: [number, string][], bookId = 'rt', chapter = 1) =>
  rows.map(([verse, text]) => ({ bookId, chapter, verse, text }));

const FIXTURE: readonly FixtureBook[] = [
  { id: 'rt', chapters: [{ v: SENTENCES }, { v: [[1, 'Capítulo dois um.'], [2, 'Capítulo dois dois.']] }] },
  { id: 'ab', chapters: [{ v: [[1, 'Abdias um.'], [2, 'Abdias dois.'], [3, 'Abdias três.']] }] },
];

async function setup(overrides: { provide: unknown; useValue: unknown }[] = []): Promise<AppDb> {
  const db = createTestDb();
  const fake = createFakeFetch(await buildDataset(FIXTURE));
  await installBible(db, { baseUrl: TEST_BASE_URL, fetchFn: fake.fn });
  TestBed.configureTestingModule({
    providers: [...testProviders(db), { provide: CLOCK, useValue: () => NOW }, ...overrides],
  });
  return db;
}

describe('pickFromChapter (não cortar frases)', () => {
  const texts = SENTENCES.map(([, t]) => t);

  it('um versículo: só versículos que são frases completas', () => {
    const picks = new Set<string>();
    const rand = seeded(1);
    for (let k = 0; k < 200; k++) picks.add(refToSlug(pickFromChapter(asVerses(SENTENCES), 'versiculo', rand)!));
    expect([...picks].sort()).toEqual(['rt.1.1', 'rt.1.6', 'rt.1.8']);
  });

  it('pequeno trecho: respeita 2 a 5 versículos, frases e aspas', () => {
    const rand = seeded(2);
    for (let k = 0; k < 300; k++) {
      const ref = pickFromChapter(asVerses(SENTENCES), 'trecho', rand)!;
      const i = SENTENCES.findIndex(([n]) => n === ref.verseStart);
      const j = SENTENCES.findIndex(([n]) => n === ref.verseEnd);
      expect(j - i + 1).toBeGreaterThanOrEqual(2);
      expect(j - i + 1).toBeLessThanOrEqual(5);
      expect(isCompletePassage(texts, i, j)).toBe(true);
      // Nunca começa no v. 3 (meio de frase) nem no 5 (dentro da fala), nem termina no 2, 4 ou 9.
      expect([3, 5]).not.toContain(ref.verseStart);
      expect([2, 4, 9]).not.toContain(ref.verseEnd);
    }
  });

  it('passagem maior: 6 a 15 versículos existentes (a lacuna no v. 7 não conta)', () => {
    const picks = new Set<string>();
    const rand = seeded(3);
    for (let k = 0; k < 100; k++) picks.add(refToSlug(pickFromChapter(asVerses(SENTENCES), 'passagem', rand)!));
    expect([...picks].sort()).toEqual(['rt.1.1-6', 'rt.1.1-8', 'rt.1.2-8']);
    expect(pickFromChapter(asVerses(SENTENCES.slice(0, 5)), 'passagem', rand)).toBeNull();
  });

  it('capítulo completo e exclusão de referências recentes', () => {
    expect(pickFromChapter(asVerses(SENTENCES), 'capitulo', seeded(4))).toEqual({ bookId: 'rt', chapter: 1 });
    expect(pickFromChapter(asVerses(SENTENCES), 'capitulo', seeded(4), new Set(['rt.1']))).toBeNull();
    const exclude = new Set(['rt.1.1', 'rt.1.6']);
    expect(pickFromChapter(asVerses(SENTENCES), 'versiculo', seeded(5), exclude)).toEqual({
      bookId: 'rt',
      chapter: 1,
      verseStart: 8,
      verseEnd: 8,
    });
  });
});

describe('programação diária', () => {
  it('todas as entradas são referências válidas do catálogo', () => {
    expect(DAILY_PLAN.length).toBeGreaterThanOrEqual(365);
    for (const [text, anchor] of DAILY_PLAN) {
      const ref = parseCompactRef(text);
      expect(ref, text).not.toBeNull();
      const book = getCatalogBook(ref!.bookId);
      expect(book, text).toBeDefined();
      expect(ref!.chapter).toBeLessThanOrEqual(book!.chapterCount);
      expect(anchor.length).toBeGreaterThan(0);
    }
    expect(new Set(DAILY_PLAN.map(([r]) => r)).size).toBe(DAILY_PLAN.length);
  });

  it('é determinística e avança um item por dia', () => {
    expect(dailyPlanRef(TODAY)).toEqual(dailyPlanRef(TODAY));
    const i = dailyPlanIndex(TODAY);
    expect(dailyPlanIndex(addDays(TODAY, 1))).toBe((i + 1) % DAILY_PLAN.length);
    expect(dailyPlanIndex(addDays(TODAY, DAILY_PLAN.length))).toBe(i);
    expect(dailyPlanIndex('1970-01-01')).toBe(0);
  });
});

describe('DailyReadingService', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup()));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('grava a passagem do dia na primeira consulta e a mantém', async () => {
    const service = TestBed.inject(DailyReadingService);
    expect(service.todayKey()).toBe(TODAY);
    const ref = await service.refFor(TODAY);
    expect(ref).toEqual(dailyPlanRef(TODAY));
    expect(await db.daily_readings.get(TODAY)).toEqual({ date: TODAY, ref, planVersion: DAILY_PLAN_VERSION });
    expect(await service.refFor(TODAY)).toEqual(ref);
  });

  it('respeita a passagem já gravada para a data (mesmo se a programação mudar)', async () => {
    const saved: PassageRef = { bookId: 'ab', chapter: 1, verseStart: 1, verseEnd: 2 };
    await db.daily_readings.put({ date: TODAY, ref: saved, planVersion: 0 });
    const today = await TestBed.inject(DailyReadingService).today();
    expect(today.ref).toEqual(saved);
    expect(today.verses.map((v) => v.text)).toEqual(['Abdias um.', 'Abdias dois.']);
  });
});

describe('RandomPassageService', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup([{ provide: RANDOM_SOURCE, useValue: seeded(42) }])));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('sorteia nos 4 modos apenas versículos existentes', async () => {
    const service = TestBed.inject(RandomPassageService);
    for (const mode of ['versiculo', 'trecho', 'passagem', 'capitulo'] as const) {
      const result = await service.draw(mode);
      expect(['rt', 'ab']).toContain(result.ref.bookId);
      expect(result.verses.length).toBeGreaterThan(0);
      for (const v of result.verses) expect(v.text.length).toBeGreaterThan(0);
      if (mode === 'capitulo') expect(result.ref.verseStart).toBeUndefined();
    }
  });

  it('não repete referências em sequência e guarda as últimas sorteadas', async () => {
    const service = TestBed.inject(RandomPassageService);
    const seen: string[] = [];
    // 8 versículos sorteáveis no conjunto de teste (rt 1: 3, rt 2: 2, ab 1: 3).
    for (let k = 0; k < 8; k++) seen.push(refToSlug((await service.draw('versiculo')).ref));
    expect(new Set(seen).size).toBe(8);
    // Com todas as opções entre as recentes, o sorteio falha com mensagem clara (na Bíblia real há milhares).
    await expect(service.draw('versiculo')).rejects.toThrow('Não foi possível sortear');
    expect((await service.recent())[0]).toBe(seen.at(-1));
    expect(await service.recent()).toEqual([...seen].reverse());
    expect(RECENT_RANDOM_LIMIT).toBe(20);
  });
});

describe('computeStats (sequência de dias)', () => {
  it('conta dias distintos e a sequência atual', () => {
    const dates = ['2026-11-28', '2026-11-29', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-01'];
    expect(computeStats(dates, TODAY)).toEqual({
      currentStreak: 4,
      longestStreak: 4,
      totalDays: 4,
      totalReadings: 6,
      readToday: true,
    });
  });

  it('mantém a sequência até ontem se ainda não leu hoje, e zera depois de um dia sem leitura', () => {
    expect(computeStats(['2026-11-29', '2026-11-30'], TODAY).currentStreak).toBe(2);
    expect(computeStats(['2026-11-29', '2026-11-30'], TODAY).readToday).toBe(false);
    expect(computeStats(['2026-11-29'], TODAY).currentStreak).toBe(0);
    expect(computeStats([], TODAY).totalDays).toBe(0);
  });

  it('calcula a maior sequência atravessando meses e anos', () => {
    const dates = ['2025-12-30', '2025-12-31', '2026-01-01', '2026-03-01'];
    expect(computeStats(dates, TODAY).longestStreak).toBe(3);
  });
});

describe('ReadingHistoryService', () => {
  let db: AppDb;
  beforeEach(async () => (db = await setup([{ provide: READ_DWELL_MS, useValue: 10 }])));
  afterEach(async () => {
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  it('registra data, hora, referência e tipo; a mesma leitura no mesmo dia não duplica', async () => {
    const service = TestBed.inject(ReadingHistoryService);
    const ref: PassageRef = { bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 3 };
    const first = await service.record(ref, 'daily');
    expect(first).toMatchObject({ date: TODAY, timestamp: NOW, bookId: 'rt', chapter: 1, verseStart: 1, verseEnd: 3, readingType: 'daily' });
    await service.record(ref, 'daily');
    await service.record({ bookId: 'rt', chapter: 2 }, 'manual');
    const list = await service.list();
    expect(list).toHaveLength(2);
    expect(await service.hasReadToday('daily')).toBe(true);
    expect(await service.hasReadToday('random')).toBe(false);
    expect(await service.stats()).toMatchObject({ currentStreak: 1, totalDays: 1, totalReadings: 2, readToday: true });
    expect(service.changes()).toBe(3);
  });

  it('track registra após o tempo mínimo e pode ser cancelado', async () => {
    const service = TestBed.inject(ReadingHistoryService);
    const cancel = service.track({ bookId: 'ab', chapter: 1 }, 'manual');
    cancel();
    await new Promise((r) => setTimeout(r, 40));
    expect(await db.reading_history.count()).toBe(0);

    const recorded = new Promise((resolve) => service.track({ bookId: 'ab', chapter: 1 }, 'random', resolve));
    await recorded;
    expect((await service.list())[0]).toMatchObject({ bookId: 'ab', readingType: 'random' });
  });
});
