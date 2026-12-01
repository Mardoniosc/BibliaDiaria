import { describe, expect, it } from 'vitest';

import { BOOK_CATALOG } from '../../src/app/core/data/book-catalog.ts';
import { loadInputs } from './build-bible.ts';
import { validateDailyPlan } from './daily-plan-check.ts';
import { applyErrataOp, ErrataError, type WorkBook } from './errata.ts';
import { runPipeline } from './pipeline.ts';
import { sanitizeVerse } from './sanitize.ts';

describe('sanitizeVerse', () => {
  it.each([
    ['No princípio criou Deus o céu e a terra. ', 'No princípio criou Deus o céu e a terra.'],
    ['carregará com a sua iniquidade. (ver nota)', 'carregará com a sua iniquidade.'],
    ['Filhos de Ger­son: Lební e Semei.', 'Filhos de Gerson: Lební e Semei.'],
    ['A’ hora da morte, chamou', 'À hora da morte, chamou'],
    ['E’s tu porventura', 'És tu porventura'],
    ['Jesus respondeu: "O ’ geração incrédula', 'Jesus respondeu: "Ó geração incrédula'],
    ['que jurei (dar)_ a Abraão', 'que jurei (dar) a Abraão'],
    ['Vós_(que)_sois justos', 'Vós (que) sois justos'],
    ['disse ao rei (porque as suas entranhas se enterneceram por seu filho)_: Senhor', 'disse ao rei (porque as suas entranhas se enterneceram por seu filho): Senhor'],
    ['Mas Job, respondendo, disse:1', 'Mas Job, respondendo, disse:'],
    ['triunfarei da Filisteia."1', 'triunfarei da Filisteia."'],
    ['disse-Ihes: Deixai-nos', 'disse-lhes: Deixai-nos'],
    ['o que tiveste em vista fazendo isto ?', 'o que tiveste em vista fazendo isto?'],
    ['ficai lá, e ( não ) saiais', 'ficai lá, e (não) saiais'],
    ['e o fogo não se apaga (Is. 66, 24).', 'e o fogo não se apaga (Is. 66, 24).'],
    ['há-de vir (Ps. 2, 7)', 'há-de vir (Ps. 2, 7)'],
  ])('%s', (input, expected) => {
    expect(sanitizeVerse(input)).toBe(expected);
  });

  it('é idempotente', () => {
    const once = sanitizeVerse('Vós_(que)_sois justos ,  (ver nota)');
    expect(sanitizeVerse(once)).toBe(once);
  });
});

describe('errata', () => {
  const sample = (): Map<string, WorkBook> =>
    new Map([
      [
        'x',
        {
          id: 'x',
          chapters: [
            {
              c: 1,
              verses: [
                { n: 1, t: 'um' },
                { n: 2, t: 'B segundo' },
                { n: 2, t: 'A primeiro' },
                { n: 3, t: 'tres' },
                { n: 3, t: 'tres' },
              ],
            },
          ],
        },
      ],
    ]);

  it('une registros divididos na ordem indicada', () => {
    const books = sample();
    applyErrataOp(books, { id: 'm', op: 'merge', book: 'x', chapter: 1, verse: 2, order: ['A', 'B'], reason: '' });
    expect(books.get('x')!.chapters[0].verses.map((v) => `${v.n}:${v.t}`)).toEqual(['1:um', '2:A primeiro B segundo', '3:tres', '3:tres']);
  });

  it('remove a ocorrência indicada de duplicatas idênticas', () => {
    const books = sample();
    applyErrataOp(books, { id: 'd', op: 'delete', book: 'x', chapter: 1, verse: 3, prefix: 'tres', occurrence: 2, reason: '' });
    expect(books.get('x')!.chapters[0].verses.filter((v) => v.n === 3)).toHaveLength(1);
  });

  it('falha quando o alvo é ambíguo ou não existe', () => {
    expect(() =>
      applyErrataOp(sample(), { id: 'd', op: 'delete', book: 'x', chapter: 1, verse: 3, prefix: 'tres', reason: '' }),
    ).toThrow(ErrataError);
    expect(() =>
      applyErrataOp(sample(), { id: 'r', op: 'replace', book: 'x', chapter: 1, verse: 1, find: 'zzz', replace: 'y', reason: '' }),
    ).toThrow(ErrataError);
    expect(() =>
      applyErrataOp(sample(), { id: 'n', op: 'renumber', book: 'x', chapter: 1, verse: 1, to: 3, prefix: 'um', reason: '' }),
    ).toThrow(ErrataError);
  });
});

describe('pipeline com os dados reais', () => {
  const { source, list, errata } = loadInputs();
  const result = runPipeline(source, list, errata);
  const book = (id: string) => result.books.find((b) => b.id === id)!;
  const verse = (id: string, c: number, v: number) => book(id).chapters[c - 1].verses.find((x) => x.n === v)?.t;

  it('mantém o cânon completo', () => {
    expect(result.totals.books).toBe(73);
    expect(result.totals.chapters).toBe(1334);
    expect(result.sourceTotals.verses).toBe(35624);
    // 29 registros removidos + 4 uniões (cada uma reduz 1 registro)
    expect(result.totals.verses).toBe(35624 - 33);
    expect(result.books.map((b) => b.id)).toEqual(BOOK_CATALOG.map((b) => b.id));
    for (const cat of BOOK_CATALOG) expect(book(cat.id).chapters).toHaveLength(cat.chapterCount);
  });

  it('usa os textos corretos em referências conhecidas', () => {
    expect(verse('gn', 1, 1)).toBe('No princípio criou Deus o céu e a terra.');
    expect(verse('jo', 3, 16)).toBe(
      'Porque Deus amou de tal modo o mundo, que lhe deu seu Filho unigênito, para que todo o que crê nele não pereça, mas tenha a vida eterna.',
    );
    expect(verse('sl', 22, 1)).toContain('O Senhor me apascenta');
    expect(verse('ap', 22, 21)).toBe('A graça de Nosso Senhor Jesus Cristo seja com todos. Amen.');
  });

  it('1–2 Macabeus vêm depois de Ester (ordem da fonte)', () => {
    const ids = result.books.map((b) => b.id);
    expect(ids.indexOf('1mc')).toBe(ids.indexOf('est') + 1);
    expect(verse('1mc', 1, 1)).toBeTruthy();
  });

  it('preserva lacunas de numeração sem renumerar', () => {
    const gn15 = book('gn').chapters[14].verses.map((v) => v.n);
    expect(gn15).not.toContain(4);
    expect(gn15).toContain(5);
    expect(book('sl').chapters[114].verses[0].n).toBe(10); // Sl 115 começa no v. 10
  });

  it('corrige Esdras 6 sem reconstruir texto', () => {
    const esd6 = book('esd').chapters[5];
    expect(esd6.verses.map((v) => v.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
    expect(esd6.note).toContain('9 a 13');
    expect(verse('esd', 6, 14)).toMatch(/^Os anciãos dos Judeus/);
    expect(verse('esd', 4, 14)).toMatch(/^Nós, lembrando-nos do sal/);
  });

  it('aplica uniões e remoções da errata', () => {
    expect(verse('est', 1, 12)).toBe(
      'Ela, porém, recusou-se a obedecer à ordem do rei transmitida pelos eunucos. O rei, irado com isto, todo transportado em furor,',
    );
    expect(verse('lc', 9, 41)).toMatch(/^Jesus respondeu: "Ó geração incrédula/);
    expect(verse('sl', 118, 126)).toMatch(/^É tempo, Senhor/);
    expect(verse('ct', 7, 13)).toMatch(/^As mandrágoras espalham/);
    expect(book('ct').chapters[6].verses.at(-1)!.n).toBe(13);
    expect(verse('jr', 31, 24)).toContain('os lavradores e os que pastoreiam');
  });

  it('não deixa marcadores ou duplicatas', () => {
    for (const b of result.books) {
      for (const c of b.chapters) {
        const nums = c.verses.map((v) => v.n);
        expect(new Set(nums).size).toBe(nums.length);
        for (const v of c.verses) {
          expect(v.t).not.toMatch(/ver nota|[{}[\]*_®’­]| {2}/i);
          expect(v.t).toBe(v.t.trim());
        }
      }
    }
  });

  it('não tem cópias de versículos vizinhos (Sl 132,1, Is 9,16, Jó 38,35)', () => {
    for (const b of result.books) {
      b.chapters.forEach((c, ci) => {
        c.verses.forEach((v, i) => {
          if (i > 0) expect(v.t, `${b.id} ${c.c}:${v.n}`).not.toBe(c.verses[i - 1].t);
          const next = b.chapters[ci + 1]?.verses.find((x) => x.n === v.n);
          if (next && v.t.length > 60) expect(v.t, `${b.id} ${c.c}:${v.n}`).not.toBe(next.t);
        });
      });
    }
    expect(verse('sl', 132, 1)).toBeUndefined();
    expect(verse('sl', 132, 2)).toMatch(/^E como um azeite precioso/);
    expect(book('sl').chapters[131].note).toMatch(/cópia do Salmo 133,1/);
    expect(verse('is', 9, 16)).toBeUndefined();
    expect(verse('job', 38, 35)).toBeUndefined();
  });

  it('conta exatamente as chamadas de nota removidas', () => {
    expect(result.sanitize.counts['trailing-footnote-digit']).toBe(15);
    expect(result.sanitize.counts['ver-nota']).toBe(1722);
  });
});

describe('programação da leitura do dia', () => {
  const { source, list, errata } = loadInputs();
  const result = runPipeline(source, list, errata);

  it('todas as entradas existem, contêm a âncora e não cortam frases', () => {
    expect(validateDailyPlan(result.books)).toEqual([]);
  });

  it('detecta referências inexistentes, âncoras erradas e frases cortadas', () => {
    const errors = validateDailyPlan(result.books, [
      ['jo 3:16-17', 'amou de tal modo o mundo'],
      ['jo 22:1', 'x'],
      ['jo 3:16-17', 'esta âncora não existe'],
      ['gl 2:20', 'Cristo que vive em mim'],
      ['xx 1:1', 'a'],
    ]);
    expect(errors).toEqual([
      'a programação tem 5 entradas (mínimo 365)',
      'jo 22:1: capítulo inexistente',
      'jo 3:16-17: entrada duplicada',
      'gl 2:20: a passagem corta uma frase',
      'xx 1:1: referência inválida',
    ]);
  });
});
