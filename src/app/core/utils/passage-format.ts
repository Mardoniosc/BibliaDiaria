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
