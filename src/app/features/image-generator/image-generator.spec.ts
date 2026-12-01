import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDataset, createFakeFetch, TEST_BASE_URL } from '../../../testing/bible-fixtures';
import { createTestDb, disposeTestDb, testProviders } from '../../../testing/test-providers';
import { routes } from '../../app.routes';
import type { AppDb } from '../../core/db/app-db';
import type { ImageLayout } from '../../core/image/image-renderer';
import { BIBLE_FETCH, BIBLE_USE_WORKER, BibleInstallService } from '../../core/services/bible-install.service';
import {
  type GeneratedImage,
  imageContentFor,
  imageFileName,
  ImageGeneratorService,
} from '../../core/services/image-generator.service';
import { SettingsService } from '../../core/services/settings.service';
import { CLOCK } from '../../core/utils/clock';

const NOW = new Date(2026, 11, 1, 9, 30).getTime();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('ImageGeneratorService (funções auxiliares)', () => {
  it('monta o conteúdo com o texto exato da tradução e a referência', () => {
    const verses = [
      { vid: 1, bookId: 'jo', chapter: 3, verse: 16, text: 'Porque Deus amou.' },
      { vid: 2, bookId: 'jo', chapter: 3, verse: 17, text: ' Não enviou o Filho. ' },
    ];
    const content = imageContentFor({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 17 }, verses, '1 de dezembro de 2026');
    expect(content).toEqual({
      text: 'Porque Deus amou. Não enviou o Filho.',
      reference: 'João 3:16-17',
      translation: 'Bíblia Católica · trad. Pe. Matos Soares',
      appName: 'Bíblia Diária',
      date: '1 de dezembro de 2026',
    });
  });

  it('gera nomes de arquivo sem acentos nem espaços', () => {
    expect(imageFileName({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 18 })).toBe('biblia-diaria-joao-3-16-18.png');
    expect(imageFileName({ bookId: '1cor', chapter: 13 })).toBe('biblia-diaria-1-corintios-13.png');
  });
});

describe('ImageGeneratorService.share', () => {
  const image: GeneratedImage = {
    blob: new Blob(['png'], { type: 'image/png' }),
    layout: {} as ImageLayout,
    fileName: 'biblia-diaria-joao-3-16.png',
  };
  let service: ImageGeneratorService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ImageGeneratorService);
    URL.createObjectURL ??= () => 'blob:teste';
    URL.revokeObjectURL ??= () => undefined;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('compartilha o arquivo PNG quando o navegador permite', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true });
    expect(await service.share(image, 'texto')).toBe('shared');
    const data = share.mock.calls[0][0] as ShareData;
    expect(data.files?.[0].name).toBe('biblia-diaria-joao-3-16.png');
    expect(data.files?.[0].type).toBe('image/png');
    expect(data.text).toBe('texto');
  });

  it('baixa a imagem quando o compartilhamento de arquivos não é suportado', async () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined, canShare: undefined });
    const download = vi.spyOn(service, 'download').mockImplementation(() => undefined);
    expect(await service.share(image, 'texto')).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(image);
  });

  it('respeita o cancelamento pelo usuário', async () => {
    const abort = Object.assign(new Error('cancelado'), { name: 'AbortError' });
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn().mockRejectedValue(abort), canShare: () => true });
    const download = vi.spyOn(service, 'download');
    expect(await service.share(image, 'texto')).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });
});

describe('Tela "Criar imagem"', () => {
  let db: AppDb;

  beforeEach(async () => {
    // jsdom não implementa canvas: a prévia fica vazia, mas a tela continua funcional.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    db = createTestDb();
    const fake = createFakeFetch(await buildDataset());
    TestBed.configureTestingModule({
      providers: [
        ...testProviders(db, routes),
        { provide: BIBLE_FETCH, useValue: fake.fn },
        { provide: BIBLE_USE_WORKER, useValue: false },
        { provide: CLOCK, useValue: () => NOW },
      ],
    });
    const install = TestBed.inject(BibleInstallService);
    Object.defineProperty(install, 'baseUrl', { get: () => TEST_BASE_URL });
    await install.init();
    await TestBed.inject(SettingsService).ready;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
    await disposeTestDb(db);
  });

  async function settle(harness: RouterTestingHarness): Promise<HTMLElement> {
    for (let k = 0; k < 4; k++) {
      await sleep(20);
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
    return harness.routeNativeElement!;
  }

  it('abre a passagem da URL e volta para o leitor no mesmo intervalo', async () => {
    const harness = await RouterTestingHarness.create('/imagem?p=rt.1.1-2');
    const el = await settle(harness);
    expect(el.querySelector('[data-testid="image-ref"]')?.textContent).toBe('Rute 1:1-2');
    expect(el.querySelector('[data-testid="image-preview"]')?.getAttribute('aria-label')).toBe(
      'Prévia da imagem: Rute 1:1-2, Degradê azul, Instagram Stories',
    );
    expect(el.querySelector('[data-testid="back-to-reading"]')?.getAttribute('href')).toBe('/biblia/rt/1?v=1-2');
  });

  it('sem passagem na URL, usa a leitura do dia; "Voltar" respeita a origem', async () => {
    await db.daily_readings.put({ date: '2026-12-01', ref: { bookId: 'ab', chapter: 1, verseStart: 2, verseEnd: 3 }, planVersion: 1 });
    const harness = await RouterTestingHarness.create('/imagem?origem=diaria');
    const el = await settle(harness);
    expect(el.querySelector('[data-testid="image-ref"]')?.textContent).toBe('Abdias 1:2-3');
    expect(el.querySelector('[data-testid="back-to-reading"]')?.getAttribute('href')).toBe('/diaria');
  });

  it('as escolhas do editor são lembradas nas configurações', async () => {
    const harness = await RouterTestingHarness.create('/imagem?p=fm.1');
    let el = await settle(harness);
    const pick = (name: string, label: string) => {
      const input = [...el.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].find((i) =>
        i.closest('label')?.textContent?.includes(label),
      )!;
      input.click();
    };
    pick('img-format', 'Instagram Feed');
    pick('img-bg', 'Céu estrelado');
    pick('img-font', 'Montserrat');
    pick('img-emblem', 'Bíblia');
    const signature = el.querySelector<HTMLInputElement>('#img-signature')!;
    signature.value = 'Família Silva ';
    signature.dispatchEvent(new Event('input'));
    el = await settle(harness);
    // O espaço final continua no campo enquanto se digita.
    expect(signature.value).toBe('Família Silva ');
    await sleep(500);
    const saved = (await db.settings.get('user'))!.imagePreferences;
    expect(saved).toMatchObject({
      format: 'feed',
      background: 'landscape-stars',
      font: 'montserrat',
      emblem: 'bible',
      signature: 'Família Silva',
    });
    expect(el.querySelector('[data-testid="image-preview"]')?.getAttribute('aria-label')).toContain('Céu estrelado, Instagram Feed');
  });

  it('mostra erro claro quando o navegador não consegue gerar a imagem', async () => {
    const harness = await RouterTestingHarness.create('/imagem?p=rt.2');
    let el = await settle(harness);
    el.querySelector<HTMLButtonElement>('[data-testid="generate"]')!.click();
    el = await settle(harness);
    expect(el.querySelector('[data-testid="image-feedback"]')?.textContent).toContain('Canvas indisponível');
  });
});
