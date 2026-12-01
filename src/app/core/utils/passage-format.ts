import { getCatalogBook } from '../data/book-catalog';
import type { PassageRef } from '../models/passage-ref.model';

/**
 * Formata uma referência: "João 3", "João 3:16", "João 3:16-18".
 * `abbr` usa a abreviação ("Jo 3:16").
 */
export function formatRef(ref: PassageRef, style: 'name' | 'abbr' = 'name'): string {
  const book = getCatalogBook(ref.bookId);
  const label = book ? (style === 'abbr' ? book.abbr : book.name) : ref.bookId;
  const base = `${label} ${ref.chapter}`;
  if (ref.verseStart === undefined) return base;
  if (ref.verseEnd === undefined || ref.verseEnd === ref.verseStart) return `${base}:${ref.verseStart}`;
  return `${base}:${ref.verseStart}-${ref.verseEnd}`;
}

/** Interpreta "16" ou "16-18" (também aceita "–"). Retorna null se inválido. */
export function parseVerseRange(value: string | null | undefined): { start: number; end: number } | null {
  if (!value) return null;
  const m = /^\s*(\d{1,3})\s*(?:[-–]\s*(\d{1,3}))?\s*$/.exec(value);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  if (a < 1 || b < 1) return null;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

export function formatVerseRange(start: number, end: number): string {
  return start === end ? String(start) : `${start}-${end}`;
}

/** Texto para copiar/compartilhar: versículos + referência + tradução. */
export function passageShareText(ref: PassageRef, verses: readonly { verse: number; text: string }[]): string {
  const multiple = verses.length > 1;
  const body = verses.map((v) => (multiple ? `${v.verse} ${v.text}` : v.text)).join(' ');
  return `"${body}"\n— ${formatRef(ref)} (Bíblia Católica, trad. Pe. Matos Soares)`;
}

/** Referência para URLs: "jo.3.16-18" ou "sl.22" (capítulo inteiro). */
export function refToSlug(ref: PassageRef): string {
  const base = `${ref.bookId}.${ref.chapter}`;
  if (ref.verseStart === undefined) return base;
  return `${base}.${formatVerseRange(ref.verseStart, ref.verseEnd ?? ref.verseStart)}`;
}

/** Inverso de `refToSlug`. Retorna null para formatos inválidos ou livros inexistentes. */
export function slugToRef(slug: string | null | undefined): PassageRef | null {
  if (!slug) return null;
  const m = /^([a-z0-9]+)\.(\d{1,3})(?:\.(\d{1,3}(?:-\d{1,3})?))?$/.exec(slug);
  if (!m || !getCatalogBook(m[1])) return null;
  const chapter = Number(m[2]);
  if (m[3] === undefined) return { bookId: m[1], chapter };
  const range = parseVerseRange(m[3]);
  return range ? { bookId: m[1], chapter, verseStart: range.start, verseEnd: range.end } : null;
}

/** Duas referências apontam para a mesma passagem. */
export function sameRef(a: PassageRef, b: PassageRef): boolean {
  return (
    a.bookId === b.bookId &&
    a.chapter === b.chapter &&
    a.verseStart === b.verseStart &&
    (a.verseEnd ?? a.verseStart) === (b.verseEnd ?? b.verseStart)
  );
}
