/**
 * Quebra de linhas e ajuste automático do tamanho do texto da imagem.
 * Módulo puro: a medição é injetada (canvas no app, função falsa nos testes).
 */

/** Largura de `text` desenhado em 100 px (a largura escala linearmente com o tamanho). */
export type Measure100 = (text: string) => number;

export interface FitOptions {
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly maxFont: number;
  readonly minFont: number;
  /** Multiplicador da altura de linha. */
  readonly lineHeight: number;
}

export interface FitResult {
  /** O texto coube inteiro, sem ultrapassar a área, em algum tamanho ≥ minFont. */
  readonly fits: boolean;
  readonly fontSize: number;
  readonly lines: readonly string[];
  /** Altura ocupada pelas linhas (linhas × tamanho × altura de linha). */
  readonly height: number;
  /** Maior largura de linha, no tamanho escolhido. */
  readonly width: number;
}

/** Mede palavras uma vez (em 100 px) e reaproveita: rápido para o ajuste por busca binária. */
export function createWordMeasurer(measure100: Measure100): (words: readonly string[], px: number) => number {
  const cache = new Map<string, number>();
  const get = (w: string) => {
    let v = cache.get(w);
    if (v === undefined) {
      v = measure100(w);
      cache.set(w, v);
    }
    return v;
  };
  return (words, px) => {
    if (words.length === 0) return 0;
    let total = get(' ') * (words.length - 1);
    for (const w of words) total += get(w);
    return (total * px) / 100;
  };
}

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/**
 * Quebra gulosa por palavras. Retorna null se alguma palavra sozinha não couber
 * na largura (nunca corta palavras no meio).
 */
export function wrapWords(
  words: readonly string[],
  maxWidth: number,
  px: number,
  width: (words: readonly string[], px: number) => number,
): string[][] | null {
  const lines: string[][] = [];
  let current: string[] = [];
  for (const word of words) {
    if (width([word], px) > maxWidth) return null;
    const candidate = [...current, word];
    if (current.length > 0 && width(candidate, px) > maxWidth) {
      lines.push(current);
      current = [word];
    } else {
      current = candidate;
    }
  }
  if (current.length) lines.push(current);
  // Evita uma palavra sozinha na última linha quando a anterior pode cedê-la.
  if (lines.length >= 2 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2) {
    const prev = lines[lines.length - 2];
    const moved = [prev[prev.length - 1], ...lines[lines.length - 1]];
    if (width(moved, px) <= maxWidth) {
      lines[lines.length - 2] = prev.slice(0, -1);
      lines[lines.length - 1] = moved;
    }
  }
  return lines;
}

/**
 * Encontra o MAIOR tamanho (inteiro, entre minFont e maxFont) em que o texto
 * cabe inteiro na área. Se nem no mínimo couber, `fits` é false e o resultado
 * traz o layout no tamanho mínimo (quem desenha deve recortar e avisar).
 */
export function fitText(text: string, options: FitOptions, measure100: Measure100): FitResult {
  const words = splitWords(text);
  const width = createWordMeasurer(measure100);
  const layoutAt = (px: number) => {
    const lines = wrapWords(words, options.maxWidth, px, width);
    if (!lines) return null;
    const height = lines.length * px * options.lineHeight;
    return { lines, height, ok: height <= options.maxHeight };
  };
  const max = Math.max(options.minFont, Math.floor(options.maxFont));
  const min = Math.max(1, Math.floor(options.minFont));

  let lo = min;
  let hi = max;
  let best: { px: number; lines: string[][]; height: number } | null = null;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const layout = layoutAt(mid);
    if (layout?.ok) {
      best = { px: mid, lines: layout.lines, height: layout.height };
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  // A quebra de linhas não é estritamente monótona: confere alguns tamanhos acima.
  if (best) {
    for (let px = best.px + 1; px <= Math.min(max, best.px + 3); px++) {
      const layout = layoutAt(px);
      if (layout?.ok) best = { px, lines: layout.lines, height: layout.height };
    }
  }
  const fits = best !== null;
  const chosen = best ?? { px: min, ...(layoutAt(min) ?? { lines: words.map((w) => [w]), height: Infinity }) };
  const lines = chosen.lines.map((l) => l.join(' '));
  return {
    fits,
    fontSize: chosen.px,
    lines,
    height: chosen.lines.length * chosen.px * options.lineHeight,
    width: Math.max(0, ...chosen.lines.map((l) => width(l, chosen.px))),
  };
}
