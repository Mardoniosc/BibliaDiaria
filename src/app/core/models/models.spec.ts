import { describe, expect, it } from 'vitest';

import { makeVid, splitVid } from './bible-verse.model';
import { DEFAULT_SETTINGS, sanitizeSettings } from './user-settings.model';

describe('makeVid / splitVid', () => {
  it('gera chaves ordenáveis e reversíveis', () => {
    const a = makeVid(1, 1, 1);
    const b = makeVid(1, 1, 2);
    const c = makeVid(1, 2, 1);
    const d = makeVid(73, 22, 21);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(c).toBeLessThan(d);
    expect(splitVid(d)).toEqual({ bookOrder: 73, chapter: 22, verse: 21 });
    expect(splitVid(makeVid(23, 118, 176))).toEqual({ bookOrder: 23, chapter: 118, verse: 176 });
  });

  it('rejeita referências inválidas', () => {
    expect(() => makeVid(0, 1, 1)).toThrow(RangeError);
    expect(() => makeVid(1, 0, 1)).toThrow(RangeError);
    expect(() => makeVid(1, 1, 0)).toThrow(RangeError);
    expect(() => makeVid(1, 1000, 1)).toThrow(RangeError);
    expect(() => makeVid(1.5, 1, 1)).toThrow(RangeError);
  });
});

describe('sanitizeSettings', () => {
  it('retorna os padrões para entrada inválida', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('lixo')).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings([])).toEqual(DEFAULT_SETTINGS);
  });

  it('limita fonte e espaçamento aos intervalos permitidos', () => {
    const s = sanitizeSettings({ fontSize: 99, lineHeight: 0.2 });
    expect(s.fontSize).toBe(30);
    expect(s.lineHeight).toBe(1.4);
    expect(sanitizeSettings({ fontSize: 3 }).fontSize).toBe(14);
    expect(sanitizeSettings({ fontSize: Number.NaN }).fontSize).toBe(DEFAULT_SETTINGS.fontSize);
  });

  it('valida tema e horário de notificação', () => {
    expect(sanitizeSettings({ theme: 'sepia' }).theme).toBe('sepia');
    expect(sanitizeSettings({ theme: 'neon' }).theme).toBe('light');
    expect(sanitizeSettings({ theme: 'neon' }, 'dark').theme).toBe('dark');
    expect(sanitizeSettings({ notificationTime: '21:30' }).notificationTime).toBe('21:30');
    expect(sanitizeSettings({ notificationTime: '25:00' }).notificationTime).toBe('07:00');
    expect(sanitizeSettings({ notificationEnabled: 'sim' }).notificationEnabled).toBe(false);
  });

  it('valida preferências de imagem', () => {
    const s = sanitizeSettings({ imagePreferences: { format: 'feed', align: 'diagonal', signature: 'x'.repeat(200) } });
    expect(s.imagePreferences.format).toBe('feed');
    expect(s.imagePreferences.align).toBe('center');
    expect(s.imagePreferences.signature).toBe('');
  });

  it('aceita apenas fundos, fontes e opções conhecidos; normaliza a assinatura', () => {
    const s = sanitizeSettings({
      imagePreferences: {
        background: 'landscape-sea',
        font: 'comic-sans',
        textColor: 'gold',
        textScale: 'xl',
        emblem: 'bible',
        frame: true,
        texture: 'sim',
        signature: '  @maria   e   família  ',
      },
    });
    expect(s.imagePreferences).toMatchObject({
      background: 'landscape-sea',
      font: 'cormorant',
      textColor: 'gold',
      textScale: 'md',
      emblem: 'bible',
      frame: true,
      texture: true,
      signature: '@maria e família',
    });
    expect(sanitizeSettings({ imagePreferences: { signature: 'y'.repeat(70) } }).imagePreferences.signature).toHaveLength(40);
  });
});
