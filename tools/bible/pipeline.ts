/**
 * Pipeline puro (sem E/S): fonte → catálogo → sanitização → errata → validação.
 */
import { BOOK_CATALOG, type CatalogBook } from '../../src/app/core/data/book-catalog.ts';
import { type ErrataFile, applyErrata, type WorkBook } from './errata.ts';
import { createSanitizeStats, RESIDUAL_PATTERNS, sanitizeVerse, type SanitizeStats } from './sanitize.ts';

export interface SourceVerse {
  numero: number;
  texto: string;
}
export interface SourceChapter {
  capitulo: number;
  versiculos: SourceVerse[];
}
export interface SourceBook {
  livro: string;
  capitulos: SourceChapter[];
}
export interface SourceListEntry {
  livro: string;
  quantidadeCap: number;
}

export interface PipelineResult {
  readonly books: WorkBook[];
  readonly sanitize: SanitizeStats;
  readonly sourceTotals: { books: number; chapters: number; verses: number };
  readonly totals: { books: number; chapters: number; verses: number };
  /** Capítulos cuja numeração tem lacunas (números ausentes), após a errata. */
  readonly gaps: { book: string; chapter: number; missing: number[]; first: number }[];
}

export class PipelineError extends Error {}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new PipelineError(message);
}

/** Valida a estrutura bruta do JSON de origem. */
export function validateSourceShape(source: unknown): asserts source is SourceBook[] {
  assert(Array.isArray(source), 'biblia.json: esperado um array de livros');
  for (const [i, b] of (source as unknown[]).entries()) {
    const book = b as SourceBook;
    assert(typeof book?.livro === 'string' && Array.isArray(book.capitulos), `livro #${i + 1}: estrutura inválida`);
    for (const c of book.capitulos) {
      assert(Number.isInteger(c?.capitulo) && Array.isArray(c.versiculos), `${book.livro}: capítulo inválido`);
      for (const v of c.versiculos) {
        assert(Number.isInteger(v?.numero) && typeof v.texto === 'string', `${book.livro} ${c.capitulo}: versículo inválido`);
      }
    }
  }
}

export function runPipeline(source: unknown, list: SourceListEntry[], errata: ErrataFile): PipelineResult {
  validateSourceShape(source);
  assert(source.length === BOOK_CATALOG.length, `esperados ${BOOK_CATALOG.length} livros, encontrados ${source.length}`);

  // 1. Mapeia pelo NOME (a ordem de listalivros.json difere da de biblia.json).
  const byName = new Map(source.map((b) => [b.livro, b]));
  const listByAbbr = new Map(list.map((e) => [e.livro, e.quantidadeCap]));
  const sanitize = createSanitizeStats();
  const books = new Map<string, WorkBook>();
  let srcChapters = 0;
  let srcVerses = 0;

  for (const cat of BOOK_CATALOG) {
    const src = byName.get(cat.sourceName);
    assert(src, `livro não encontrado na fonte: "${cat.sourceName}" (${cat.id})`);
    const fromList = listByAbbr.get(cat.sourceAbbr);
    assert(fromList !== undefined, `livro ausente em listalivros.json: ${cat.sourceAbbr}`);
    assert(src.capitulos.length === cat.chapterCount, `${cat.id}: ${src.capitulos.length} capítulos na fonte, catálogo diz ${cat.chapterCount}`);
    assert(fromList === cat.chapterCount, `${cat.id}: listalivros.json diz ${fromList} capítulos`);

    const work: WorkBook = { id: cat.id, chapters: [] };
    src.capitulos.forEach((c, idx) => {
      assert(c.capitulo === idx + 1, `${cat.id}: capítulos fora de sequência (${c.capitulo} na posição ${idx + 1})`);
      srcChapters++;
      work.chapters.push({
        c: c.capitulo,
        verses: c.versiculos.map((v) => {
          srcVerses++;
          return { n: v.numero, t: sanitizeVerse(v.texto, `${cat.abbr} ${c.capitulo},${v.numero}`, sanitize) };
        }),
      });
    });
    books.set(cat.id, work);
  }

  // 2. Correções pontuais.
  applyErrata(books, errata);

  // 3. Validação final.
  const gaps: PipelineResult['gaps'] = [];
  let chapters = 0;
  let verses = 0;
  for (const cat of BOOK_CATALOG) {
    const book = books.get(cat.id)!;
    for (const ch of book.chapters) {
      chapters++;
      assert(ch.verses.length > 0, `${cat.id} ${ch.c}: capítulo vazio`);
      let prev = 0;
      for (const v of ch.verses) {
        verses++;
        assert(v.n > prev, `${cat.id} ${ch.c}: numeração não crescente (${prev} → ${v.n})`);
        assert(v.n >= 1 && v.n <= 999, `${cat.id} ${ch.c}: número inválido ${v.n}`);
        assert(v.t.length > 0, `${cat.id} ${ch.c},${v.n}: texto vazio`);
        for (const r of RESIDUAL_PATTERNS) {
          assert(!r.pattern.test(v.t), `${cat.id} ${ch.c},${v.n}: resíduo "${r.id}" em: ${v.t}`);
        }
        prev = v.n;
      }
      const nums = new Set(ch.verses.map((v) => v.n));
      const first = ch.verses[0].n;
      const missing: number[] = [];
      for (let n = first; n <= prev; n++) if (!nums.has(n)) missing.push(n);
      if (missing.length || first !== 1) gaps.push({ book: cat.id, chapter: ch.c, missing, first });
    }
  }

  return {
    books: BOOK_CATALOG.map((c) => books.get(c.id)!),
    sanitize,
    sourceTotals: { books: source.length, chapters: srcChapters, verses: srcVerses },
    totals: { books: BOOK_CATALOG.length, chapters, verses },
    gaps,
  };
}

export function catalogById(): Map<string, CatalogBook> {
  return new Map(BOOK_CATALOG.map((b) => [b.id, b]));
}
