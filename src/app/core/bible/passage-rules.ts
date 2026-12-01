/**
 * Regras para escolher passagens que não cortam frases no meio.
 *
 * Módulo puro (sem Angular): usado pelo sorteio no app e pela validação da
 * programação de leituras diárias no Node.
 *
 * Na tradução Matos Soares é comum uma frase ocupar vários versículos
 * (versículos que terminam em "," ";" ou ":"). Uma passagem só é considerada
 * completa quando:
 *  - começa no início de uma frase (o versículo anterior termina uma frase e o
 *    primeiro começa com letra maiúscula);
 *  - termina no fim de uma frase (pontuação final e, se houver versículo
 *    seguinte, ele começa com maiúscula);
 *  - não deixa aspas abertas (número par de aspas no trecho).
 */

/** Aspas, parênteses e colchetes que podem fechar uma frase. */
const CLOSERS = new Set(['"', "'", '”', '’', '»', ')', ']']);

/** O texto termina uma frase (., !, ?, …), ignorando aspas/parênteses de fechamento. */
export function endsSentence(text: string): boolean {
  let t = text.trimEnd();
  while (t.length > 0 && CLOSERS.has(t[t.length - 1])) t = t.slice(0, -1).trimEnd();
  return /[.!?…]$/.test(t);
}

/** A primeira letra do texto é maiúscula (ignora aspas, travessões e parênteses iniciais). */
export function startsSentence(text: string): boolean {
  const m = /\p{L}/u.exec(text);
  if (!m) return false;
  const ch = m[0];
  return ch === ch.toLocaleUpperCase('pt-BR') && ch !== ch.toLocaleLowerCase('pt-BR');
}

/** Quantidade par de aspas retas (a fonte usa apenas `"`). */
export function hasBalancedQuotes(texts: readonly string[]): boolean {
  let count = 0;
  for (const t of texts) for (const ch of t) if (ch === '"') count++;
  return count % 2 === 0;
}

/** O versículo de índice `i` pode iniciar uma passagem completa. */
export function canStartAt(texts: readonly string[], i: number): boolean {
  return startsSentence(texts[i]) && (i === 0 || endsSentence(texts[i - 1]));
}

/** O versículo de índice `j` pode encerrar uma passagem completa. */
export function canEndAt(texts: readonly string[], j: number): boolean {
  return endsSentence(texts[j]) && (j === texts.length - 1 || startsSentence(texts[j + 1]));
}

export interface CompletePassageOptions {
  /**
   * Exige aspas equilibradas (padrão: sim). A programação curada desliga esta
   * regra, porque discursos longos (ex.: Sermão da Montanha) abrem aspas num
   * capítulo e só as fecham muito depois.
   */
  readonly balancedQuotes?: boolean;
}

/** `texts[i..j]` (inclusive) forma uma passagem que não corta frases. */
export function isCompletePassage(
  texts: readonly string[],
  i: number,
  j: number,
  options: CompletePassageOptions = {},
): boolean {
  if (i < 0 || j >= texts.length || i > j) return false;
  if (!canStartAt(texts, i) || !canEndAt(texts, j)) return false;
  return options.balancedQuotes === false || hasBalancedQuotes(texts.slice(i, j + 1));
}

/**
 * Todos os intervalos `[i, j]` (índices no array, não números de versículo)
 * com `minLen..maxLen` versículos que formam passagens completas.
 */
export function findCompletePassages(
  texts: readonly string[],
  minLen: number,
  maxLen: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < texts.length; i++) {
    if (!canStartAt(texts, i)) continue;
    for (let len = minLen; len <= maxLen; len++) {
      const j = i + len - 1;
      if (j >= texts.length) break;
      if (canEndAt(texts, j) && hasBalancedQuotes(texts.slice(i, j + 1))) out.push([i, j]);
    }
  }
  return out;
}
