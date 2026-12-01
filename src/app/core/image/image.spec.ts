import { describe, expect, it } from 'vitest';

import { DEFAULT_IMAGE_PREFERENCES, type ImagePreferences } from '../models/user-settings.model';
import { type Ctx2D, drawImage, type ImageContent, layoutImage, type MeasureText, renderImage } from './image-renderer';
import {
  contrastRatio,
  getBackground,
  IMAGE_BACKGROUNDS,
  IMAGE_FONTS,
  IMAGE_FORMATS,
  type ImageAlign,
  worstContrast,
} from './image-templates';
import { fitText, wrapWords, createWordMeasurer } from './text-layout';

/** Medida falsa e previsível: cada caractere ocupa metade do tamanho da fonte. */
const pxOf = (font: string) => Number(/(\d+(?:\.\d+)?)px/.exec(font)![1]);
const fakeMeasure: MeasureText = (font, text) => text.length * pxOf(font) * 0.5;
const measure100 = (text: string) => text.length * 50;

const SHORT: ImageContent = {
  text: 'Porque Deus amou de tal modo o mundo, que lhe deu seu Filho unigênito.',
  reference: 'João 3:16',
  translation: 'Bíblia Católica · trad. Pe. Matos Soares',
  appName: 'Bíblia Diária',
  date: '1 de dezembro de 2026',
};
const LONG: ImageContent = {
  ...SHORT,
  reference: 'Salmos 118:1-4',
  text: Array.from({ length: 4 }, () =>
    'Bem-aventurados aqueles, cujo caminho é imaculado, que andam na lei do Senhor, e de todo o coração o buscam.',
  ).join(' '),
};
const HUGE: ImageContent = { ...SHORT, text: 'palavra '.repeat(3000) };

const prefs = (patch: Partial<ImagePreferences> = {}): ImagePreferences => ({ ...DEFAULT_IMAGE_PREFERENCES, ...patch });

describe('quebra de linhas e ajuste do texto', () => {
  const width = createWordMeasurer(measure100);

  it('nunca corta palavras e respeita a largura', () => {
    const lines = wrapWords('um dois três quatro cinco seis sete oito'.split(' '), 300, 20, width)!;
    expect(lines.flat().join(' ')).toBe('um dois três quatro cinco seis sete oito');
    for (const l of lines) expect(width(l, 20)).toBeLessThanOrEqual(300);
    expect(wrapWords(['inconstitucionalissimamente'], 100, 20, width)).toBeNull();
  });

  it('evita deixar uma palavra sozinha na última linha', () => {
    const lines = wrapWords('aa bb cc dd ee ff gg'.split(' '), 260, 20, width)!;
    expect(lines.at(-1)!.length).toBeGreaterThan(1);
  });

  it('escolhe o maior tamanho que cabe (igual à busca exaustiva)', () => {
    const opts = { maxWidth: 800, maxHeight: 600, maxFont: 120, minFont: 20, lineHeight: 1.3 };
    const result = fitText(SHORT.text, opts, measure100);
    expect(result.fits).toBe(true);
    let expected = 0;
    for (let px = 120; px >= 20; px--) {
      const lines = wrapWords(SHORT.text.split(' '), 800, px, width);
      if (lines && lines.length * px * 1.3 <= 600) {
        expected = px;
        break;
      }
    }
    expect(result.fontSize).toBe(expected);
    expect(result.height).toBeLessThanOrEqual(600);
    expect(result.width).toBeLessThanOrEqual(800);
  });

  it('informa quando o texto não cabe nem no tamanho mínimo', () => {
    const result = fitText(HUGE.text, { maxWidth: 800, maxHeight: 600, maxFont: 120, minFont: 20, lineHeight: 1.3 }, measure100);
    expect(result.fits).toBe(false);
    expect(result.fontSize).toBe(20);
  });
});

describe('layout da imagem: o texto nunca ultrapassa a área segura', () => {
  const aligns: ImageAlign[] = ['left', 'center', 'right'];
  const cases = IMAGE_FORMATS.flatMap((format) =>
    IMAGE_FONTS.flatMap((font) =>
      aligns.flatMap((align) =>
        [SHORT, LONG].map((content) => ({ format, font: font.id, align, content })),
      ),
    ),
  );

  it.each(IMAGE_FORMATS.map((f) => [f.id, f]))('%s: dimensões e área segura', (_, format) => {
    const layout = layoutImage(format, prefs({ format: format.id }), SHORT, fakeMeasure);
    expect([layout.width, layout.height]).toEqual([format.width, format.height]);
    expect(layout.safe.y).toBeGreaterThanOrEqual(format.height * format.safeTop - 1);
    expect(layout.safe.y + layout.safe.h).toBeLessThanOrEqual(format.height * (1 - format.safeBottom) + 1);
  });

  it(`todas as combinações de formato × fonte × alinhamento × texto (${cases.length})`, () => {
    for (const c of cases) {
      const p = prefs({ format: c.format.id, font: c.font, align: c.align, showDate: true, signature: '@familia.oracao', frame: true });
      const layout = layoutImage(c.format, p, c.content, fakeMeasure);
      const label = `${c.format.id}/${c.font}/${c.align}/${c.content.reference}`;
      expect(layout.fits, label).toBe(true);
      const { x, y, w, h } = layout.safe;
      for (const t of layout.texts) {
        const left = t.align === 'left' ? t.x : t.align === 'right' ? t.x - t.width : t.x - t.width / 2;
        expect(left, `${label}: ${t.role}`).toBeGreaterThanOrEqual(x - 0.5);
        expect(left + t.width, `${label}: ${t.role}`).toBeLessThanOrEqual(x + w + 0.5);
        expect(t.y - t.size / 2, `${label}: ${t.role}`).toBeGreaterThanOrEqual(y - 0.5);
        expect(t.y + t.size / 2, `${label}: ${t.role}`).toBeLessThanOrEqual(y + h + 0.5);
      }
      // O versículo termina antes da referência, que termina antes do rodapé.
      const verses = layout.texts.filter((t) => t.role === 'verse');
      const ref = layout.texts.find((t) => t.role === 'reference')!;
      const footer = layout.texts.filter((t) => t.role === 'footer');
      const lastVerse = verses.at(-1)!;
      expect(lastVerse.y + lastVerse.size / 2, label).toBeLessThan(ref.y - ref.size / 2);
      expect(ref.y, label).toBeLessThan(footer[0].y);
      expect(footer.map((f) => f.text)).toEqual(['Bíblia Diária', '1 de dezembro de 2026', '@familia.oracao']);
      // Emblema acima do texto.
      expect(layout.emblem!.y + layout.emblem!.h, label).toBeLessThan(verses[0].y - verses[0].size / 2);
    }
  });

  it('textos curtos ficam maiores; tamanho "Grande" nunca reduz a fonte', () => {
    const feed = IMAGE_FORMATS.find((f) => f.id === 'feed')!;
    const short = layoutImage(feed, prefs(), SHORT, fakeMeasure).fontSize;
    const long = layoutImage(feed, prefs(), LONG, fakeMeasure).fontSize;
    expect(short).toBeGreaterThan(long);
    expect(layoutImage(feed, prefs({ textScale: 'lg' }), SHORT, fakeMeasure).fontSize).toBeGreaterThanOrEqual(short);
    expect(layoutImage(feed, prefs({ textScale: 'sm' }), SHORT, fakeMeasure).fontSize).toBeLessThan(short);
  });

  it('passagem longa demais: avisa (fits = false) e limita o texto à área', () => {
    const layout = layoutImage(IMAGE_FORMATS[3], prefs({ format: 'landscape' }), HUGE, fakeMeasure);
    expect(layout.fits).toBe(false);
    const ref = layout.texts.find((t) => t.role === 'reference')!;
    expect(layout.textArea.y + layout.textArea.h).toBeLessThan(ref.y - ref.size / 2);
  });

  it('sem emblema, tradução e rodapé: só versículo e referência', () => {
    const layout = layoutImage(
      IMAGE_FORMATS[1],
      prefs({ emblem: 'none', showTranslation: false, showAppName: false, showDate: false, signature: '  ', divider: false }),
      SHORT,
      fakeMeasure,
    );
    expect(layout.emblem).toBeNull();
    expect(layout.divider).toBeNull();
    expect(new Set(layout.texts.map((t) => t.role))).toEqual(new Set(['verse', 'reference']));
  });
});

/** Contexto 2D falso que registra as chamadas. */
function fakeContext(): { ctx: Ctx2D; calls: string[]; texts: string[] } {
  const calls: string[] = [];
  const texts: string[] = [];
  const state: Record<string, unknown> = { font: '10px sans-serif' };
  const gradient = { addColorStop: () => undefined };
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.push(prop);
        if (prop === 'measureText') return { width: fakeMeasure(String(target['font']), String(args[0])) };
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return gradient;
        if (prop === 'fillText') texts.push(String(args[0]));
        return undefined;
      };
    },
    set(target, prop: string, value) {
      target[prop] = value;
      return true;
    },
  }) as unknown as Ctx2D;
  return { ctx, calls, texts };
}

describe('desenho', () => {
  it('desenha todos os fundos, emblemas e elementos sem erros', () => {
    for (const bg of IMAGE_BACKGROUNDS) {
      for (const emblem of ['none', 'cross', 'bible'] as const) {
        const { ctx, texts, calls } = fakeContext();
        const p = prefs({ background: bg.id, emblem, frame: true, light: true, texture: true, showDate: true });
        const layout = renderImage(ctx, IMAGE_FORMATS[0], p, SHORT, 0.5);
        expect(texts).toEqual(layout.texts.map((t) => t.text));
        expect(calls).toContain('setTransform');
        expect(calls.filter((c) => c === 'save').length).toBe(calls.filter((c) => c === 'restore').length);
      }
    }
  });

  it('recorta o texto quando a passagem não cabe', () => {
    const { ctx, calls } = fakeContext();
    const layout = layoutImage(IMAGE_FORMATS[1], prefs(), HUGE, fakeMeasure);
    drawImage(ctx, layout, prefs());
    expect(calls).toContain('clip');
  });

  it('é determinístico (a mesma entrada gera as mesmas chamadas)', () => {
    const a = fakeContext();
    const b = fakeContext();
    const p = prefs({ background: 'landscape-wheat' });
    renderImage(a.ctx, IMAGE_FORMATS[2], p, SHORT);
    renderImage(b.ctx, IMAGE_FORMATS[2], p, SHORT);
    expect(a.calls).toEqual(b.calls);
  });
});

describe('cores', () => {
  it('a cor automática do texto tem contraste AA (≥ 4,5:1) em todos os fundos', () => {
    for (const bg of IMAGE_BACKGROUNDS) {
      expect(worstContrast(bg.text, bg), bg.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('calcula a razão de contraste WCAG', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    expect(getBackground('inexistente').id).toBe('gradient-blue');
  });
});

describe('aspas', () => {
  it('envolve o texto em aspas só quando ele não tem aspas próprias', () => {
    const verse = (text: string) =>
      layoutImage(IMAGE_FORMATS[1], prefs(), { ...SHORT, text }, fakeMeasure)
        .texts.filter((t) => t.role === 'verse')
        .map((t) => t.text)
        .join(' ');
    expect(verse('Tudo posso naquele que me conforta.')).toBe('“Tudo posso naquele que me conforta.”');
    expect(verse('Jesus disse-lhe: "Eu sou o caminho."')).toBe('Jesus disse-lhe: "Eu sou o caminho."');
  });
});
