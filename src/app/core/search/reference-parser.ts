/**
 * Interpreta referências bíblicas digitadas na busca: "João 3:16",
 * "jo 3,16-18", "1 Cor 13", "1cor13.4", "Salmos 23", "Gênesis".
 * Módulo puro (sem Angular).
 */
import { BOOK_CATALOG, type CatalogBook, normalizeForMatch } from '../data/book-catalog';

export interface ParsedReference {
  readonly bookId: string;
  readonly chapter?: number;
  readonly verseStart?: number;
  readonly verseEnd?: number;
}

/** Mapa nome/abreviação normalizados → livro. */
const ALIASES = new Map<string, CatalogBook>();
for (const book of BOOK_CATALOG) {
  for (const alias of [...book.aliases, normalizeForMatch(book.sourceName), normalizeForMatch(book.sourceAbbr)]) {
    if (!ALIASES.has(alias)) ALIASES.set(alias, book);
    ALIASES.set(alias.replace(/\s+/g, ''), ALIASES.get(alias.replace(/\s+/g, '')) ?? book);
  }
}

/** Variações do nome do livro: "i cor" → "1 cor", "1 cor" → "1cor". */
function bookCandidates(raw: string): string[] {
  const base = raw.replace(/\s+/g, ' ').trim();
  const roman = base.replace(/^(iii|ii|i)\s+/, (r) => `${r.trim().length} `);
  return [...new Set([base, roman, base.replace(/\s+/g, ''), roman.replace(/\s+/g, '')])];
}

export function findBook(raw: string): CatalogBook | null {
  const candidates = bookCandidates(normalizeForMatch(raw));
  for (const c of candidates) {
    const hit = ALIASES.get(c);
    if (hit) return hit;
  }
  // Prefixo único (ex.: "efe" → Efésios), com pelo menos 3 letras.
  const key = candidates[0];
  if (key.replace(/[^a-z]/g, '').length < 3) return null;
  const matches = new Set<CatalogBook>();
  for (const [alias, book] of ALIASES) if (alias.startsWith(key)) matches.add(book);
  return matches.size === 1 ? [...matches][0] : null;
}

const REFERENCE = /^((?:[1-3]|i{1,3})?\s*[a-z][a-z ]*?)\s*(?:(\d{1,3})(?:\s*[:,. ]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?)?$/;

export function parseReference(input: string): ParsedReference | null {
  const s = input.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!s || s.length > 40) return null;
  const m = REFERENCE.exec(s);
  if (!m) return null;
  // Sem acentos, "Jó" viraria "jo" (João): o acento decide.
  const book = /^\s*jó(?!\p{L})/iu.test(input.normalize('NFC')) ? findBook('job') : findBook(m[1]);
  if (!book) return null;
  if (m[2] === undefined) return { bookId: book.id };
  const chapter = Number(m[2]);
  if (m[3] === undefined) return { bookId: book.id, chapter };
  const a = Number(m[3]);
  const b = m[4] === undefined ? a : Number(m[4]);
  return { bookId: book.id, chapter, verseStart: Math.min(a, b), verseEnd: Math.max(a, b) };
}

/**
 * Salmo na numeração hebraica (usada na maioria das Bíblias atuais) →
 * salmo(s) correspondente(s) na numeração da Vulgata, usada nesta tradução.
 * Ex.: Sl 23 (hebraico) = Sl 22 (Vulgata).
 */
export function hebrewPsalmToVulgate(psalm: number): number[] {
  if (psalm < 1 || psalm > 150) return [];
  if (psalm <= 8) return [psalm];
  if (psalm <= 10) return [9];
  if (psalm <= 113) return [psalm - 1];
  if (psalm <= 115) return [113];
  if (psalm === 116) return [114, 115];
  if (psalm <= 146) return [psalm - 1];
  if (psalm === 147) return [146, 147];
  return [psalm];
}
