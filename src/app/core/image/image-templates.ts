/**
 * Modelos visuais do gerador de imagens: formatos, fundos, fontes, cores e
 * preferências. Módulo puro (sem Angular), testável no Node.
 *
 * Todos os fundos são desenhados no próprio navegador (degradês e paisagens
 * procedurais): não há imagens de terceiros nem download de arquivos.
 */

export type ImageFormatId = 'story' | 'feed' | 'status' | 'landscape';

export interface ImageFormat {
  readonly id: ImageFormatId;
  readonly label: string;
  readonly description: string;
  readonly width: number;
  readonly height: number;
  /**
   * Faixas superior/inferior reservadas (fração da altura). Stories e Status
   * cobrem o topo e a base com a interface do aplicativo.
   */
  readonly safeTop: number;
  readonly safeBottom: number;
}

export const IMAGE_FORMATS: readonly ImageFormat[] = [
  { id: 'story', label: 'Instagram Stories', description: '1080 × 1920', width: 1080, height: 1920, safeTop: 0.13, safeBottom: 0.15 },
  { id: 'feed', label: 'Instagram Feed', description: '1080 × 1080', width: 1080, height: 1080, safeTop: 0.08, safeBottom: 0.08 },
  { id: 'status', label: 'Status do WhatsApp', description: '1080 × 1920', width: 1080, height: 1920, safeTop: 0.12, safeBottom: 0.12 },
  { id: 'landscape', label: 'Paisagem', description: '1200 × 630', width: 1200, height: 630, safeTop: 0.09, safeBottom: 0.09 },
];

export type LandscapeScene = 'mountains' | 'sea' | 'wheat' | 'stars';

export interface ImageBackground {
  readonly id: string;
  readonly label: string;
  readonly kind: 'gradient' | 'solid' | 'landscape';
  /** Cores do degradê (de cima para baixo) ou cor única. */
  readonly colors: readonly string[];
  readonly scene?: LandscapeScene;
  /** Cor padrão do texto e cor dos detalhes (cruz, moldura, ornamentos). */
  readonly text: string;
  readonly accent: string;
  /** Opacidade do véu escuro atrás do texto (paisagens), para garantir leitura. */
  readonly scrim?: number;
}

export const IMAGE_BACKGROUNDS: readonly ImageBackground[] = [
  { id: 'gradient-blue', label: 'Degradê azul', kind: 'gradient', colors: ['#0d1b3a', '#1c3a70', '#2b5797'], text: '#ffffff', accent: '#f0d58c' },
  { id: 'gradient-purple', label: 'Degradê roxo', kind: 'gradient', colors: ['#241040', '#4f2479', '#7e3f9e'], text: '#ffffff', accent: '#f3d6a0' },
  { id: 'gradient-gold', label: 'Degradê dourado', kind: 'gradient', colors: ['#fbf0cf', '#efd08a', '#d9a647'], text: '#2b1d07', accent: '#6b4a10' },
  { id: 'gradient-green', label: 'Degradê verde', kind: 'gradient', colors: ['#0a3326', '#135a41', '#23855e'], text: '#ffffff', accent: '#f0d58c' },
  { id: 'gradient-red', label: 'Degradê vermelho', kind: 'gradient', colors: ['#3d0a12', '#7a1726', '#a8312f'], text: '#ffffff', accent: '#f5d7a1' },
  { id: 'gradient-dark', label: 'Degradê escuro', kind: 'gradient', colors: ['#050508', '#15151d', '#262633'], text: '#f5f0e4', accent: '#d4b25c' },
  { id: 'minimal', label: 'Minimalista', kind: 'solid', colors: ['#faf7f0'], text: '#1f2633', accent: '#8a6a22' },
  { id: 'landscape-mountains', label: 'Montanhas ao amanhecer', kind: 'landscape', scene: 'mountains', colors: ['#1b2b4d', '#7d5a78', '#e59a72'], text: '#ffffff', accent: '#ffd9a8', scrim: 0.38 },
  { id: 'landscape-sea', label: 'Mar ao entardecer', kind: 'landscape', scene: 'sea', colors: ['#24345c', '#b06a63', '#f0a35e'], text: '#ffffff', accent: '#ffe0b0', scrim: 0.4 },
  { id: 'landscape-wheat', label: 'Campo de trigo', kind: 'landscape', scene: 'wheat', colors: ['#5d7fa3', '#c9b98d', '#d8a94a'], text: '#ffffff', accent: '#fff1c9', scrim: 0.45 },
  { id: 'landscape-stars', label: 'Céu estrelado', kind: 'landscape', scene: 'stars', colors: ['#020617', '#111a3f', '#2b2363'], text: '#ffffff', accent: '#e8dcff', scrim: 0.2 },
];

export interface ImageFont {
  readonly id: string;
  readonly label: string;
  readonly category: 'Elegante' | 'Clássica' | 'Moderna';
  readonly family: string;
  readonly weight: number;
  readonly style: 'normal' | 'italic';
  /** Altura de linha (multiplicador do tamanho). */
  readonly lineHeight: number;
}

export const IMAGE_FONTS: readonly ImageFont[] = [
  { id: 'cormorant', label: 'Cormorant', category: 'Elegante', family: 'Cormorant Garamond', weight: 600, style: 'normal', lineHeight: 1.25 },
  { id: 'playfair', label: 'Playfair itálico', category: 'Elegante', family: 'Playfair Display', weight: 400, style: 'italic', lineHeight: 1.35 },
  { id: 'garamond', label: 'Garamond', category: 'Clássica', family: 'EB Garamond', weight: 400, style: 'normal', lineHeight: 1.3 },
  { id: 'lora', label: 'Lora itálico', category: 'Clássica', family: 'Lora', weight: 400, style: 'italic', lineHeight: 1.4 },
  { id: 'montserrat', label: 'Montserrat', category: 'Moderna', family: 'Montserrat', weight: 600, style: 'normal', lineHeight: 1.4 },
  { id: 'inter', label: 'Inter', category: 'Moderna', family: 'Inter Variable', weight: 500, style: 'normal', lineHeight: 1.4 },
];

/** Fonte da referência, da tradução e do rodapé. */
export const UI_FONT_FAMILY = 'Inter Variable';

export interface TextColorOption {
  readonly id: string;
  readonly label: string;
  /** `null` = cor automática do fundo. */
  readonly value: string | null;
}

export const TEXT_COLORS: readonly TextColorOption[] = [
  { id: 'auto', label: 'Automática', value: null },
  { id: 'white', label: 'Branco', value: '#ffffff' },
  { id: 'cream', label: 'Creme', value: '#f5ecd7' },
  { id: 'gold', label: 'Dourado', value: '#e9c46a' },
  { id: 'navy', label: 'Azul-marinho', value: '#14254a' },
  { id: 'graphite', label: 'Grafite', value: '#1f1f22' },
];

export type TextScale = 'sm' | 'md' | 'lg';
export const TEXT_SCALES: readonly { id: TextScale; label: string; factor: number }[] = [
  { id: 'sm', label: 'Pequeno', factor: 0.75 },
  { id: 'md', label: 'Médio', factor: 1 },
  { id: 'lg', label: 'Grande', factor: 1.3 },
];

export type ImageAlign = 'left' | 'center' | 'right';
export type ImageEmblem = 'none' | 'cross' | 'bible';

export function fontString(font: Pick<ImageFont, 'family' | 'weight' | 'style'>, px: number): string {
  return `${font.style} ${font.weight} ${px}px "${font.family}"`;
}

export function getFormat(id: string): ImageFormat {
  return IMAGE_FORMATS.find((f) => f.id === id) ?? IMAGE_FORMATS[0];
}

export function getBackground(id: string): ImageBackground {
  return IMAGE_BACKGROUNDS.find((b) => b.id === id) ?? IMAGE_BACKGROUNDS[0];
}

export function getFont(id: string): ImageFont {
  return IMAGE_FONTS.find((f) => f.id === id) ?? IMAGE_FONTS[0];
}

export function getTextColor(id: string, background: ImageBackground): string {
  return TEXT_COLORS.find((c) => c.id === id)?.value ?? background.text;
}

export function getTextScale(id: string): number {
  return TEXT_SCALES.find((s) => s.id === id)?.factor ?? 1;
}

// --- Contraste (WCAG) -------------------------------------------------------

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Cor inválida: ${hex}`);
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Pior contraste entre a cor do texto e as cores do fundo (considera o véu das paisagens). */
export function worstContrast(textColor: string, background: ImageBackground): number {
  const colors = background.scrim ? background.colors.map((c) => mixWithBlack(c, background.scrim!)) : background.colors;
  return Math.min(...colors.map((c) => contrastRatio(textColor, c)));
}

export function mixWithBlack(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v * (1 - alpha)).toString(16).padStart(2, '0');
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}
