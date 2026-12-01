/** Motor de errata: correções pontuais, verificáveis e documentadas. */

export interface WorkVerse {
  n: number;
  t: string;
}

export interface WorkChapter {
  c: number;
  verses: WorkVerse[];
  note?: string;
}

export interface WorkBook {
  id: string;
  chapters: WorkChapter[];
}

interface BaseOp {
  readonly id: string;
  readonly book: string;
  readonly chapter: number;
  readonly reason: string;
}

export type ErrataOp =
  | (BaseOp & { op: 'delete'; verse: number; prefix: string; occurrence?: number })
  | (BaseOp & { op: 'merge'; verse: number; order: string[] })
  | (BaseOp & { op: 'replace'; verse: number; find: string; replace: string })
  | (BaseOp & { op: 'renumber'; verse: number; to: number; prefix: string })
  | (BaseOp & { op: 'chapterNote'; note: string });

export interface ErrataFile {
  readonly operations: readonly ErrataOp[];
}

export class ErrataError extends Error {}

function findChapter(books: Map<string, WorkBook>, op: BaseOp): WorkChapter {
  const book = books.get(op.book);
  if (!book) throw new ErrataError(`[${op.id}] livro inexistente: ${op.book}`);
  const chapter = book.chapters.find((c) => c.c === op.chapter);
  if (!chapter) throw new ErrataError(`[${op.id}] capítulo inexistente: ${op.book} ${op.chapter}`);
  return chapter;
}

/** Aplica uma operação. Lança erro se o alvo não for encontrado exatamente como descrito. */
export function applyErrataOp(books: Map<string, WorkBook>, op: ErrataOp): void {
  const chapter = findChapter(books, op);
  switch (op.op) {
    case 'delete': {
      const matches = chapter.verses
        .map((v, index) => ({ v, index }))
        .filter(({ v }) => v.n === op.verse && v.t.startsWith(op.prefix));
      const occurrence = op.occurrence ?? 1;
      if (op.occurrence === undefined && matches.length !== 1) {
        throw new ErrataError(`[${op.id}] esperado 1 versículo com o prefixo, encontrados ${matches.length}`);
      }
      const target = matches[occurrence - 1];
      if (!target) throw new ErrataError(`[${op.id}] ocorrência ${occurrence} não encontrada`);
      chapter.verses.splice(target.index, 1);
      return;
    }
    case 'merge': {
      const entries = chapter.verses.filter((v) => v.n === op.verse);
      if (entries.length !== op.order.length) {
        throw new ErrataError(`[${op.id}] esperados ${op.order.length} registros do v. ${op.verse}, encontrados ${entries.length}`);
      }
      const ordered = op.order.map((prefix) => {
        const found = entries.filter((e) => e.t.startsWith(prefix));
        if (found.length !== 1) throw new ErrataError(`[${op.id}] prefixo ambíguo ou ausente: "${prefix}"`);
        return found[0];
      });
      if (new Set(ordered).size !== ordered.length) throw new ErrataError(`[${op.id}] prefixos repetidos`);
      const firstIndex = chapter.verses.indexOf(entries[0]);
      chapter.verses = chapter.verses.filter((v) => v.n !== op.verse);
      chapter.verses.splice(firstIndex, 0, { n: op.verse, t: ordered.map((e) => e.t).join(' ') });
      return;
    }
    case 'replace': {
      const entries = chapter.verses.filter((v) => v.n === op.verse);
      if (entries.length !== 1) throw new ErrataError(`[${op.id}] esperado 1 registro do v. ${op.verse}, encontrados ${entries.length}`);
      const occurrences = entries[0].t.split(op.find).length - 1;
      if (occurrences !== 1) throw new ErrataError(`[${op.id}] trecho "${op.find}" encontrado ${occurrences} vezes`);
      entries[0].t = entries[0].t.replace(op.find, op.replace);
      return;
    }
    case 'renumber': {
      const entries = chapter.verses.filter((v) => v.n === op.verse && v.t.startsWith(op.prefix));
      if (entries.length !== 1) throw new ErrataError(`[${op.id}] esperado 1 registro do v. ${op.verse} com o prefixo`);
      if (chapter.verses.some((v) => v.n === op.to)) throw new ErrataError(`[${op.id}] o v. ${op.to} já existe`);
      entries[0].n = op.to;
      chapter.verses.sort((a, b) => a.n - b.n);
      return;
    }
    case 'chapterNote': {
      if (chapter.note) throw new ErrataError(`[${op.id}] capítulo já possui nota`);
      chapter.note = op.note;
      return;
    }
  }
}

export function applyErrata(books: Map<string, WorkBook>, errata: ErrataFile): void {
  const ids = new Set<string>();
  for (const op of errata.operations) {
    if (ids.has(op.id)) throw new ErrataError(`id de errata repetido: ${op.id}`);
    ids.add(op.id);
    applyErrataOp(books, op);
  }
}
