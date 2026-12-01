/**
 * Desenho da imagem com versículo em um canvas 2D.
 *
 * `layoutImage` calcula as posições (puro, testável sem canvas) e
 * `drawImage` desenha. Tudo é gerado localmente: degradês e paisagens
 * procedurais, sem imagens externas.
 */
import type { ImagePreferences } from '../models/user-settings.model';
import {
  fontString,
  getBackground,
  getFont,
  getTextColor,
  getTextScale,
  type ImageAlign,
  type ImageBackground,
  type ImageFont,
  type ImageFormat,
  relativeLuminance,
  UI_FONT_FAMILY,
} from './image-templates';
import { fitText } from './text-layout';

export interface ImageContent {
  /** Texto da passagem (versículos unidos, sem números). */
  readonly text: string;
  /** Ex.: "João 3:16-18". */
  readonly reference: string;
  readonly translation: string;
  readonly appName: string;
  /** Data já formatada (exibida se `showDate`). */
  readonly date: string;
}

/** Mede a largura de `text` com a fonte CSS `font`. */
export type MeasureText = (font: string, text: string) => number;

export interface DrawnText {
  readonly role: 'verse' | 'reference' | 'translation' | 'footer';
  readonly text: string;
  readonly x: number;
  /** Centro vertical da linha. */
  readonly y: number;
  readonly size: number;
  readonly font: string;
  readonly align: ImageAlign;
  readonly width: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface ImageLayout {
  readonly width: number;
  readonly height: number;
  /** O texto coube inteiro no tamanho mínimo ou maior. */
  readonly fits: boolean;
  readonly fontSize: number;
  /** Área segura do conteúdo. */
  readonly safe: Rect;
  /** Área disponível para o texto do versículo (usada como recorte se não couber). */
  readonly textArea: Rect;
  readonly texts: readonly DrawnText[];
  readonly emblem: Rect | null;
  readonly divider: { readonly x1: number; readonly x2: number; readonly y: number } | null;
  readonly background: ImageBackground;
  readonly textColor: string;
  readonly accent: string;
  readonly verseFont: ImageFont;
}

const UI_FONT = { family: UI_FONT_FAMILY, style: 'normal' as const };

function anchorX(align: ImageAlign, safe: Rect): number {
  return align === 'left' ? safe.x : align === 'right' ? safe.x + safe.w : safe.x + safe.w / 2;
}

export function layoutImage(
  format: ImageFormat,
  prefs: ImagePreferences,
  content: ImageContent,
  measure: MeasureText,
): ImageLayout {
  const W = format.width;
  const H = format.height;
  const m = Math.min(W, H);
  const pad = Math.round(m * 0.085);
  const top0 = Math.round(Math.max(pad, H * format.safeTop));
  const bottom0 = Math.round(H - Math.max(pad, H * format.safeBottom));
  const safe: Rect = { x: pad, y: top0, w: W - 2 * pad, h: bottom0 - top0 };
  const align = prefs.align;
  const x = anchorX(align, safe);
  const background = getBackground(prefs.background);
  const textColor = getTextColor(prefs.textColor, background);
  const verseFont = getFont(prefs.font);
  const texts: DrawnText[] = [];

  // Emblema (cruz ou Bíblia) no topo.
  let top = top0;
  let emblem: Rect | null = null;
  if (prefs.emblem !== 'none') {
    const s = Math.round(m * 0.075);
    const ex = align === 'left' ? safe.x : align === 'right' ? safe.x + safe.w - s : x - s / 2;
    emblem = { x: ex, y: top0, w: s, h: s };
    top = top0 + s + Math.round(s * 0.5);
  }

  // Rodapé: nome do app, data e assinatura.
  const footerItems = [
    prefs.showAppName ? content.appName : '',
    prefs.showDate ? content.date : '',
    prefs.signature.trim(),
  ].filter(Boolean);
  const fs = Math.round(m * 0.03);
  const footerLine = Math.round(fs * 1.5);
  let bottom = bottom0;
  if (footerItems.length) {
    const footerTop = bottom0 - footerItems.length * footerLine;
    footerItems.forEach((text, i) => {
      const font = fontString({ ...UI_FONT, weight: i === 0 && prefs.showAppName ? 600 : 400 }, fs);
      texts.push({ role: 'footer', text, x, y: footerTop + i * footerLine + footerLine / 2, size: fs, font, align, width: measure(font, text) });
    });
    bottom = footerTop - Math.round(fs * 1.2);
  }

  // Bloco da referência (e da tradução).
  const refSize = Math.round(m * 0.042);
  const transSize = Math.round(m * 0.026);
  const refBlock = Math.round(refSize * 1.3) + (prefs.showTranslation ? Math.round(transSize * 1.6) : 0);
  const dividerGap = prefs.divider ? Math.round(m * 0.075) : Math.round(m * 0.045);

  // Texto do versículo: maior tamanho que cabe na área restante.
  const available = Math.max(0, bottom - top - dividerGap - refBlock);
  const scale = getTextScale(prefs.textScale);
  // Aspas externas só quando o texto não traz aspas próprias (falas), para não
  // misturar estilos; o texto da tradução nunca é alterado.
  const body = content.text.trim();
  const quoted = /["“”]/.test(body) ? body : `“${body}”`;
  const fit = fitText(
    quoted,
    {
      maxWidth: safe.w,
      maxHeight: available,
      maxFont: Math.max(Math.round(m * 0.03), Math.round(m * 0.085 * scale)),
      minFont: Math.round(m * 0.03),
      lineHeight: verseFont.lineHeight,
    },
    (t) => measure(fontString(verseFont, 100), t),
  );
  const lineH = fit.fontSize * verseFont.lineHeight;
  const textH = fit.fits ? fit.height : available;
  const groupH = textH + dividerGap + refBlock;
  const groupTop = top + Math.max(0, (bottom - top - groupH) / 2);
  const verseFontStr = fontString(verseFont, fit.fontSize);
  fit.lines.forEach((line, i) => {
    texts.push({
      role: 'verse',
      text: line,
      x,
      y: groupTop + i * lineH + lineH / 2,
      size: fit.fontSize,
      font: verseFontStr,
      align,
      width: measure(verseFontStr, line),
    });
  });

  // Ornamento separador.
  const dividerY = groupTop + textH + dividerGap / 2;
  let divider: ImageLayout['divider'] = null;
  if (prefs.divider) {
    const dw = Math.min(safe.w * 0.35, m * 0.22);
    const x1 = align === 'left' ? safe.x : align === 'right' ? safe.x + safe.w - dw : x - dw / 2;
    divider = { x1, x2: x1 + dw, y: dividerY };
  }

  const refY = groupTop + textH + dividerGap + refSize * 0.65;
  const refFont = fontString({ ...UI_FONT, weight: 600 }, refSize);
  texts.push({ role: 'reference', text: content.reference, x, y: refY, size: refSize, font: refFont, align, width: measure(refFont, content.reference) });
  if (prefs.showTranslation) {
    const tFont = fontString({ ...UI_FONT, weight: 400 }, transSize);
    texts.push({
      role: 'translation',
      text: content.translation,
      x,
      y: refY + refSize * 0.65 + transSize * 0.9,
      size: transSize,
      font: tFont,
      align,
      width: measure(tFont, content.translation),
    });
  }

  return {
    width: W,
    height: H,
    fits: fit.fits,
    fontSize: fit.fontSize,
    safe,
    textArea: { x: safe.x, y: top, w: safe.w, h: available },
    texts,
    emblem,
    divider,
    background,
    textColor,
    accent: prefs.textColor === 'auto' ? background.accent : textColor,
    verseFont,
  };
}

// --- Desenho -----------------------------------------------------------------

/** Subconjunto do contexto 2D usado (facilita testes com um contexto falso). */
export type Ctx2D = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'beginPath'
  | 'closePath'
  | 'moveTo'
  | 'lineTo'
  | 'quadraticCurveTo'
  | 'bezierCurveTo'
  | 'arc'
  | 'rect'
  | 'roundRect'
  | 'fill'
  | 'stroke'
  | 'clip'
  | 'fillRect'
  | 'fillText'
  | 'measureText'
  | 'createLinearGradient'
  | 'createRadialGradient'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'setTransform'
> & {
  fillStyle: CanvasRenderingContext2D['fillStyle'];
  strokeStyle: CanvasRenderingContext2D['strokeStyle'];
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
};

/** Gerador pseudoaleatório determinístico (mulberry32): a mesma imagem sempre sai igual. */
export function seededRandom(seed: string): () => number {
  let a = 0;
  for (const ch of seed) a = (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function verticalGradient(ctx: Ctx2D, colors: readonly string[], y0: number, y1: number, x0 = 0, x1 = 0): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), c));
  return g;
}

function drawRidge(ctx: Ctx2D, W: number, base: number, amp: number, steps: number, rand: () => number, color: string, H: number): void {
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, base - rand() * amp);
  for (let i = 1; i <= steps; i++) {
    const x = (W * i) / steps;
    const peak = base - (0.35 + rand() * 0.65) * amp;
    ctx.lineTo(x - W / steps / 2, peak);
    ctx.lineTo(x, base - rand() * amp * 0.45);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx: Ctx2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function drawScene(ctx: Ctx2D, bg: ImageBackground, W: number, H: number): void {
  const rand = seededRandom(bg.id);
  const m = Math.min(W, H);
  // O mar fica mais baixo para o sol não ficar atrás da referência.
  const horizon = H * (bg.scene === 'sea' ? 0.82 : 0.74);
  ctx.fillStyle = verticalGradient(ctx, bg.colors, 0, horizon);
  ctx.fillRect(0, 0, W, H);
  switch (bg.scene) {
    case 'mountains':
      glow(ctx, W * 0.68, horizon - m * 0.05, m * 0.55, '#ffd9a0', 0.55);
      drawRidge(ctx, W, horizon - m * 0.02, m * 0.32, 7, rand, '#5a4d6e', H);
      drawRidge(ctx, W, horizon + m * 0.06, m * 0.24, 9, rand, '#3a3352', H);
      drawRidge(ctx, W, horizon + m * 0.14, m * 0.16, 12, rand, '#1f1c33', H);
      break;
    case 'sea': {
      glow(ctx, W * 0.5, horizon, m * 0.6, '#ffc778', 0.6);
      ctx.beginPath();
      ctx.arc(W * 0.5, horizon - m * 0.01, m * 0.08, Math.PI, 2 * Math.PI);
      ctx.fillStyle = '#ffd38f';
      ctx.fill();
      ctx.fillStyle = verticalGradient(ctx, ['#4a4a78', '#1d2346', '#0c1129'], horizon, H);
      ctx.fillRect(0, horizon, W, H - horizon);
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const y = horizon + (H - horizon) * (i / 26) ** 1.4;
        const w = m * (0.05 + 0.25 * (1 - i / 26)) * (0.6 + rand() * 0.6);
        ctx.globalAlpha = 0.12 + rand() * 0.18;
        ctx.fillStyle = '#ffd59a';
        ctx.fillRect(W * 0.5 - w / 2 + (rand() - 0.5) * m * 0.04, y, w, Math.max(1, m * 0.004));
      }
      ctx.restore();
      break;
    }
    case 'wheat': {
      glow(ctx, W * 0.3, horizon - m * 0.08, m * 0.5, '#fff3c4', 0.6);
      drawRidge(ctx, W, horizon, m * 0.08, 5, rand, '#8f9a63', H);
      ctx.fillStyle = verticalGradient(ctx, ['#d9a441', '#b07a22', '#6e4610'], horizon + m * 0.02, H);
      ctx.fillRect(0, horizon + m * 0.02, W, H);
      ctx.save();
      ctx.lineCap = 'round';
      // Espigas: haste curva + espiga de grãos; as do fundo são menores e mais claras.
      const stalks = Math.round(W / 9);
      for (let i = 0; i < stalks; i++) {
        const depth = (i + rand()) / stalks;
        const sx = rand() * W;
        const sy = horizon + m * 0.05 + depth ** 1.5 * (H - horizon);
        const len = m * (0.025 + depth * 0.07);
        const lean = (rand() - 0.3) * len * 0.35;
        const tipX = sx + lean;
        const tipY = sy - len;
        ctx.globalAlpha = 0.4 + depth * 0.45;
        ctx.strokeStyle = '#c99a3d';
        ctx.lineWidth = Math.max(1, m * 0.0016 * (1 + depth * 1.5));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + lean * 0.2, sy - len * 0.55, tipX, tipY);
        ctx.stroke();
        ctx.fillStyle = depth > 0.5 ? '#f3d27a' : '#e6bd62';
        const grain = len * 0.07;
        for (let k = 0; k < 5; k++) {
          const gy = tipY + k * grain * 1.3;
          const gx = tipX - lean * 0.05 * k;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(gx + side * grain * 0.55, gy, grain * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      break;
    }
    case 'stars': {
      ctx.fillStyle = verticalGradient(ctx, bg.colors, 0, H);
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      const count = Math.round((W * H) / 3500);
      for (let i = 0; i < count; i++) {
        const x = rand() * W;
        const y = rand() * H * 0.88;
        const brightness = rand();
        const size = Math.max(0.6, rand() * m * 0.0028);
        const warm = rand() > 0.85;
        // Na faixa do texto as estrelas são raras e fracas (não parecem pontuação).
        const inTextBand = y > H * 0.2 && y < H * 0.82;
        if (inTextBand && brightness < 0.75) continue;
        ctx.globalAlpha = inTextBand ? 0.12 + brightness * 0.2 : 0.25 + brightness * 0.75;
        ctx.fillStyle = warm ? '#ffe9b8' : '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, inTextBand ? size * 0.7 : size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      glow(ctx, W * 0.78, H * 0.12, m * 0.25, '#e9e4ff', 0.35);
      ctx.beginPath();
      ctx.arc(W * 0.78, H * 0.12, m * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = '#f6f2df';
      ctx.fill();
      drawRidge(ctx, W, H * 0.9, m * 0.08, 6, rand, '#0a0f24', H);
      break;
    }
  }
  if (bg.scrim) {
    ctx.save();
    ctx.globalAlpha = bg.scrim;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawBackground(ctx: Ctx2D, bg: ImageBackground, W: number, H: number): void {
  if (bg.kind === 'landscape') return drawScene(ctx, bg, W, H);
  ctx.fillStyle = bg.kind === 'solid' ? bg.colors[0] : verticalGradient(ctx, bg.colors, 0, H, 0, W * 0.35);
  ctx.fillRect(0, 0, W, H);
}

function drawTexture(ctx: Ctx2D, bg: ImageBackground, W: number, H: number): void {
  const rand = seededRandom(`textura-${W}x${H}`);
  const dark = relativeLuminance(bg.colors[Math.floor(bg.colors.length / 2)]) < 0.4;
  const count = Math.round((W * H) / 380);
  const dot = Math.max(1, Math.round(Math.min(W, H) / 700));
  ctx.save();
  ctx.fillStyle = dark ? '#ffffff' : '#3b2a0a';
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.015 + rand() * 0.045;
    ctx.fillRect(rand() * W, rand() * H, dot, dot);
  }
  ctx.restore();
}

function drawLight(ctx: Ctx2D, bg: ImageBackground, W: number, H: number): void {
  const light = relativeLuminance(bg.colors[0]) > 0.5;
  // Luz discreta vinda do alto (em fundos escuros, forte demais deixava o topo acinzentado).
  glow(ctx, W * 0.5, H * 0.1, Math.max(W, H) * 0.55, light ? '#ffffff' : '#fff6e0', light ? 0.6 : 0.16);
}

function drawFrame(ctx: Ctx2D, W: number, H: number, color: string): void {
  const m = Math.min(W, H);
  const inset = Math.round(m * 0.04);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = Math.max(1.5, m * 0.004);
  ctx.beginPath();
  ctx.roundRect(inset, inset, W - 2 * inset, H - 2 * inset, m * 0.02);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, m * 0.0018);
  const inner = inset + m * 0.014;
  ctx.beginPath();
  ctx.roundRect(inner, inner, W - 2 * inner, H - 2 * inner, m * 0.014);
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = color;
  const d = m * 0.012;
  for (const [cx, cy] of [
    [inset, inset],
    [W - inset, inset],
    [inset, H - inset],
    [W - inset, H - inset],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - d);
    ctx.lineTo(cx + d, cy);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - d, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCross(ctx: Ctx2D, r: Rect, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = r.w * 0.11;
  const cx = r.x + r.w / 2;
  ctx.beginPath();
  ctx.moveTo(cx, r.y + r.h * 0.05);
  ctx.lineTo(cx, r.y + r.h * 0.95);
  ctx.moveTo(r.x + r.w * 0.22, r.y + r.h * 0.33);
  ctx.lineTo(r.x + r.w * 0.78, r.y + r.h * 0.33);
  ctx.stroke();
  ctx.restore();
}

function drawBible(ctx: Ctx2D, r: Rect, color: string): void {
  const { x, y, w, h } = r;
  const cx = x + w / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = w * 0.06;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Livro aberto: duas páginas curvas e a lombada.
  ctx.beginPath();
  ctx.moveTo(cx, y + h * 0.3);
  ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.12, x + w * 0.02, y + h * 0.24);
  ctx.lineTo(x + w * 0.02, y + h * 0.86);
  ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.74, cx, y + h * 0.92);
  ctx.quadraticCurveTo(x + w * 0.72, y + h * 0.74, x + w * 0.98, y + h * 0.86);
  ctx.lineTo(x + w * 0.98, y + h * 0.24);
  ctx.quadraticCurveTo(x + w * 0.72, y + h * 0.12, cx, y + h * 0.3);
  ctx.closePath();
  ctx.globalAlpha = 0.18;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, y + h * 0.3);
  ctx.lineTo(cx, y + h * 0.92);
  ctx.stroke();
  // Pequena cruz na página direita.
  ctx.lineWidth = w * 0.045;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.75, y + h * 0.36);
  ctx.lineTo(x + w * 0.75, y + h * 0.66);
  ctx.moveTo(x + w * 0.66, y + h * 0.45);
  ctx.lineTo(x + w * 0.84, y + h * 0.45);
  ctx.stroke();
  ctx.restore();
}

function drawDivider(ctx: Ctx2D, d: NonNullable<ImageLayout['divider']>, color: string, m: number): void {
  const mid = (d.x1 + d.x2) / 2;
  const s = m * 0.009;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = Math.max(1, m * 0.0025);
  ctx.beginPath();
  ctx.moveTo(d.x1, d.y);
  ctx.lineTo(mid - s * 2, d.y);
  ctx.moveTo(mid + s * 2, d.y);
  ctx.lineTo(d.x2, d.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mid, d.y - s);
  ctx.lineTo(mid + s, d.y);
  ctx.lineTo(mid, d.y + s);
  ctx.lineTo(mid - s, d.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawImage(ctx: Ctx2D, layout: ImageLayout, prefs: ImagePreferences): void {
  const { width: W, height: H, background: bg } = layout;
  const m = Math.min(W, H);
  drawBackground(ctx, bg, W, H);
  if (prefs.light) drawLight(ctx, bg, W, H);
  if (prefs.texture) drawTexture(ctx, bg, W, H);
  if (prefs.frame) drawFrame(ctx, W, H, layout.accent);
  if (layout.emblem) {
    if (prefs.emblem === 'cross') drawCross(ctx, layout.emblem, layout.accent);
    else drawBible(ctx, layout.emblem, layout.accent);
  }
  if (layout.divider) drawDivider(ctx, layout.divider, layout.accent, m);

  ctx.save();
  ctx.textBaseline = 'middle';
  // Sombra suave melhora a leitura sobre paisagens e degradês escuros.
  if (relativeLuminance(layout.textColor) > 0.5) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = m * 0.012;
    ctx.shadowOffsetY = m * 0.002;
  }
  for (const t of layout.texts) {
    if (t.role === 'verse' && !layout.fits) {
      // Nunca ultrapassa a área: recorta (a tela avisa e bloqueia a exportação).
      ctx.save();
      ctx.beginPath();
      ctx.rect(layout.textArea.x, layout.textArea.y, layout.textArea.w, layout.textArea.h);
      ctx.clip();
    }
    ctx.font = t.font;
    ctx.textAlign = t.align;
    ctx.fillStyle = layout.textColor;
    ctx.globalAlpha = t.role === 'verse' || t.role === 'reference' ? 1 : 0.82;
    ctx.fillText(t.text, t.x, t.y);
    if (t.role === 'verse' && !layout.fits) ctx.restore();
  }
  ctx.restore();
}

/** Desenha a imagem completa num contexto do tamanho do formato (ou escalado). */
export function renderImage(
  ctx: Ctx2D,
  format: ImageFormat,
  prefs: ImagePreferences,
  content: ImageContent,
  scale = 1,
): ImageLayout {
  const measure: MeasureText = (font, text) => {
    ctx.font = font;
    return ctx.measureText(text).width;
  };
  const layout = layoutImage(format, prefs, content, measure);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawImage(ctx, layout, prefs);
  ctx.restore();
  return layout;
}
