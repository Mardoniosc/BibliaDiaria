/**
 * Busca textual offline: normalização, tokenização, interpretação da consulta
 * e destaque dos termos. Módulo puro (usado no app e no Web Worker do índice).
 */

/** Minúsculas e sem acentos: "Fé" → "fe". */
export function normalizeWord(word: string): string {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

const WORD = /[\p{L}\p{N}]+/gu;

/** Palavras normalizadas do texto, na ordem (inclui as muito comuns). */
export function words(text: string): string[] {
  return Array.from(text.matchAll(WORD), (m) => normalizeWord(m[0]));
}

/**
 * Palavras muito frequentes que não entram no índice (aparecem em milhares de
 * versículos e não ajudam a encontrar nada). Frases entre aspas continuam
 * sendo conferidas no texto completo, com essas palavras.
 */
export const STOPWORDS: ReadonlySet<string> = new Set([
  'de', 'do', 'da', 'dos', 'das', 'os', 'as', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'uns', 'umas',
  'que', 'se', 'ao', 'aos', 'por', 'com', 'lhe', 'lhes',
]);

/** Termos indexáveis: normalizados, com 2+ caracteres, sem palavras comuns. */
export function indexTerms(text: string): string[] {
  return words(text).filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

export interface ParsedQuery {
  /** Termos que precisam aparecer no versículo (todos). */
  readonly terms: readonly string[];
  /** Frase exata (consulta entre aspas), já normalizada como lista de palavras. */
  readonly phrase: readonly string[] | null;
  /** O último termo também aceita palavras que começam com ele ("esper" → esperança). */
  readonly prefix: string | null;
}

/** Tamanho mínimo para a busca por prefixo do último termo. */
export const PREFIX_MIN = 3;

export function parseQuery(raw: string): ParsedQuery {
  const trimmed = raw.trim();
  const quoted = /^["“”'](.+)["“”']$/.exec(trimmed);
  const text = quoted ? quoted[1] : trimmed;
  const all = words(text);
  const terms = [...new Set(all.filter((w) => w.length >= 2 && !STOPWORDS.has(w)))];
  const phrase = quoted && all.length > 0 ? all : null;
  const last = all.at(-1);
  // Sem aspas, a última palavra digitada pode estar incompleta.
  const prefix = !quoted && last && last.length >= PREFIX_MIN && !STOPWORDS.has(last) && !/[\s.,;!?]$/.test(raw) ? last : null;
  return { terms, phrase, prefix };
}

/** Interseção de listas ordenadas (crescentes) de números. */
export function intersectSorted(lists: readonly ArrayLike<number>[]): number[] {
  if (lists.length === 0) return [];
  const sorted = [...lists].sort((a, b) => a.length - b.length);
  let result = Array.from(sorted[0]);
  for (const list of sorted.slice(1)) {
    const next: number[] = [];
    let j = 0;
    for (const v of result) {
      while (j < list.length && list[j] < v) j++;
      if (j < list.length && list[j] === v) next.push(v);
    }
    result = next;
    if (result.length === 0) break;
  }
  return result;
}

/** União ordenada (sem repetições) de listas ordenadas. */
export function unionSorted(lists: readonly ArrayLike<number>[]): number[] {
  const set = new Set<number>();
  for (const list of lists) for (let i = 0; i < list.length; i++) set.add(list[i]);
  return [...set].sort((a, b) => a - b);
}

/** O texto contém a frase (sequência exata de palavras normalizadas)? */
export function containsPhrase(text: string, phrase: readonly string[]): boolean {
  if (phrase.length === 0) return false;
  const ws = words(text);
  outer: for (let i = 0; i + phrase.length <= ws.length; i++) {
    for (let k = 0; k < phrase.length; k++) if (ws[i + k] !== phrase[k]) continue outer;
    return true;
  }
  return false;
}

export interface TextSegment {
  readonly text: string;
  readonly hit: boolean;
}

/**
 * Divide o texto ORIGINAL em trechos, marcando as palavras encontradas
 * (para destacar sem alterar nem reescrever o texto bíblico).
 */
export function highlightSegments(text: string, query: ParsedQuery): TextSegment[] {
  const exact = new Set(query.phrase ?? query.terms);
  const isHit = (w: string) => {
    const n = normalizeWord(w);
    if (query.phrase) return exact.has(n) && !STOPWORDS.has(n);
    return exact.has(n) || (query.prefix !== null && n.startsWith(query.prefix));
  };
  const out: TextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    if (!isHit(m[0])) continue;
    if (m.index > last) out.push({ text: text.slice(last, m.index), hit: false });
    out.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  // Junta trechos vizinhos do mesmo tipo.
  return out.reduce<TextSegment[]>((acc, s) => {
    const prev = acc.at(-1);
    if (prev && prev.hit === s.hit) acc[acc.length - 1] = { text: prev.text + s.text, hit: s.hit };
    else acc.push(s);
    return acc;
  }, []);
}
