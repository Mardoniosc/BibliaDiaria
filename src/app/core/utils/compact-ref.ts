import type { PassageRef } from '../models/passage-ref.model';

/**
 * Interpreta a forma compacta usada na programação diária: "jo 3:16-17",
 * "jo 3:16" ou "sl 1" (capítulo inteiro). Não verifica se o livro existe.
 */
export function parseCompactRef(value: string): PassageRef | null {
  const m = /^([a-z0-9]+) (\d{1,3})(?::(\d{1,3})(?:-(\d{1,3}))?)?$/.exec(value.trim());
  if (!m) return null;
  const chapter = Number(m[2]);
  if (m[3] === undefined) return { bookId: m[1], chapter };
  const start = Number(m[3]);
  const end = m[4] === undefined ? start : Number(m[4]);
  if (end < start) return null;
  return { bookId: m[1], chapter, verseStart: start, verseEnd: end };
}
