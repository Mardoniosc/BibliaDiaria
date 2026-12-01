import { describe, expect, it } from 'vitest';

import { formatRef, parseVerseRange, passageShareText } from '../utils/passage-format';
import { BOOK_CATALOG, getCatalogBook, getCatalogBookByOrder, normalizeForMatch } from './book-catalog';

describe('Catálogo de livros', () => {
  it('tem os 73 livros do cânon católico, em ordem, com ids únicos', () => {
    expect(BOOK_CATALOG).toHaveLength(73);
    expect(BOOK_CATALOG.filter((b) => b.testament === 'AT')).toHaveLength(46);
    expect(BOOK_CATALOG.filter((b) => b.testament === 'NT')).toHaveLength(27);
    expect(new Set(BOOK_CATALOG.map((b) => b.id)).size).toBe(73);
    BOOK_CATALOG.forEach((b, i) => expect(b.order).toBe(i + 1));
    expect(BOOK_CATALOG.reduce((n, b) => n + b.chapterCount, 0)).toBe(1334);
  });

  it('aliases não colidem entre livros', () => {
    const owner = new Map<string, string>();
    for (const b of BOOK_CATALOG) {
      for (const a of b.aliases) {
        expect(owner.get(a) ?? b.id, `alias "${a}"`).toBe(b.id);
        owner.set(a, b.id);
      }
    }
    expect(owner.get('jo')).toBe('jo');
    expect(owner.get('sl')).toBe('sl');
    expect(owner.get('salmos')).toBe('sl');
    expect(owner.get('job')).toBe('job');
  });

  it('busca por id e por ordem', () => {
    expect(getCatalogBook('jo')?.name).toBe('João');
    expect(getCatalogBook('job')?.name).toBe('Jó');
    expect(getCatalogBookByOrder(1)?.id).toBe('gn');
    expect(getCatalogBookByOrder(73)?.id).toBe('ap');
    expect(getCatalogBook('nada')).toBeUndefined();
  });

  it('normaliza acentos e pontuação', () => {
    expect(normalizeForMatch('  Cântico   dos Cânticos! ')).toBe('cantico dos canticos');
    expect(normalizeForMatch('1 Coríntios')).toBe('1 corintios');
  });
});

describe('Formatação de referências', () => {
  it('formata capítulos, versículos e intervalos', () => {
    expect(formatRef({ bookId: 'jo', chapter: 3 })).toBe('João 3');
    expect(formatRef({ bookId: 'jo', chapter: 3, verseStart: 16 })).toBe('João 3:16');
    expect(formatRef({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 })).toBe('João 3:16');
    expect(formatRef({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 18 })).toBe('João 3:16-18');
    expect(formatRef({ bookId: '1cor', chapter: 13, verseStart: 4, verseEnd: 7 }, 'abbr')).toBe('1Cor 13:4-7');
  });

  it('interpreta intervalos de versículos', () => {
    expect(parseVerseRange('16')).toEqual({ start: 16, end: 16 });
    expect(parseVerseRange('16-18')).toEqual({ start: 16, end: 18 });
    expect(parseVerseRange('18–16')).toEqual({ start: 16, end: 18 });
    expect(parseVerseRange('0')).toBeNull();
    expect(parseVerseRange('abc')).toBeNull();
    expect(parseVerseRange(undefined)).toBeNull();
  });

  it('monta o texto de compartilhamento com referência e tradução', () => {
    const one = passageShareText({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 }, [{ verse: 16, text: 'Texto.' }]);
    expect(one).toBe('"Texto."\n— João 3:16 (Bíblia Católica, trad. Pe. Matos Soares)');
    const many = passageShareText({ bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 17 }, [
      { verse: 16, text: 'A.' },
      { verse: 17, text: 'B.' },
    ]);
    expect(many).toContain('"16 A. 17 B."');
  });
});
