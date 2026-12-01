/**
 * Confere a programação da leitura do dia (src/app/core/data/daily-plan.ts)
 * contra os dados reais, depois da sanitização e da errata. Chamado pelo
 * build (que falha se houver erros) e pelos testes do pipeline.
 */
import { isCompletePassage } from '../../src/app/core/bible/passage-rules.ts';
import { getCatalogBook, normalizeForMatch } from '../../src/app/core/data/book-catalog.ts';
import { DAILY_PLAN } from '../../src/app/core/data/daily-plan.ts';
import { parseCompactRef } from '../../src/app/core/utils/compact-ref.ts';
import type { WorkBook } from './errata.ts';

/** Máximo de versículos de uma leitura diária com intervalo. */
export const DAILY_MAX_VERSES = 15;

export function validateDailyPlan(
  books: readonly WorkBook[],
  plan: readonly (readonly [string, string])[] = DAILY_PLAN,
): string[] {
  const errors: string[] = [];
  const byId = new Map(books.map((b) => [b.id, b]));
  const seen = new Set<string>();
  if (plan.length < 365) errors.push(`a programação tem ${plan.length} entradas (mínimo 365)`);
  for (const [refText, anchor] of plan) {
    const fail = (msg: string) => errors.push(`${refText}: ${msg}`);
    if (seen.has(refText)) { fail('entrada duplicada'); continue; }
    seen.add(refText);
    const ref = parseCompactRef(refText);
    if (!ref || !getCatalogBook(ref.bookId)) { fail('referência inválida'); continue; }
    const chapter = byId.get(ref.bookId)?.chapters.find((c) => c.c === ref.chapter);
    if (!chapter) { fail('capítulo inexistente'); continue; }
    const nums = chapter.verses.map((v) => v.n);
    const texts = chapter.verses.map((v) => v.t);
    const whole = ref.verseStart === undefined;
    const i = whole ? 0 : nums.indexOf(ref.verseStart!);
    const j = whole ? nums.length - 1 : nums.indexOf(ref.verseEnd!);
    if (i < 0 || j < 0) { fail('versículo inexistente nesta tradução'); continue; }
    if (!whole && j - i + 1 > DAILY_MAX_VERSES) fail(`mais de ${DAILY_MAX_VERSES} versículos`);
    const passage = normalizeForMatch(texts.slice(i, j + 1).join(' '));
    if (!anchor.trim() || !passage.includes(normalizeForMatch(anchor))) fail(`âncora "${anchor}" não encontrada no texto`);
    if (!whole && !isCompletePassage(texts, i, j, { balancedQuotes: false })) fail('a passagem corta uma frase');
  }
  return errors;
}
