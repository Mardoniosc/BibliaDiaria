import { describe, expect, it } from 'vitest';

import { hebrewPsalmToVulgate, parseReference } from './reference-parser';
import {
  containsPhrase,
  highlightSegments,
  indexTerms,
  intersectSorted,
  normalizeWord,
  parseQuery,
  unionSorted,
} from './text-search';

describe('normalização e termos', () => {
  it('ignora acentos e maiúsculas', () => {
    expect(normalizeWord('Fé')).toBe('fe');
    expect(normalizeWord('ESPERANÇA')).toBe('esperanca');
  });

  it('indexa palavras com 2+ letras, sem as muito comuns, separando hífens', () => {
    expect(indexTerms('Jesus disse-lhe: "Eu sou o caminho, a verdade e a vida."')).toEqual([
      'jesus', 'disse', 'eu', 'sou', 'caminho', 'verdade', 'vida',
    ]);
    expect(indexTerms('A fé de Abraão')).toEqual(['fe', 'abraao']);
  });
});

describe('interpretação da consulta', () => {
  it('última palavra vale como prefixo enquanto se digita', () => {
    expect(parseQuery('esper')).toEqual({ terms: ['esper'], phrase: null, prefix: 'esper' });
    expect(parseQuery('fé').prefix).toBeNull(); // curta demais para prefixo
    expect(parseQuery('amor ').prefix).toBeNull(); // palavra terminada
    expect(parseQuery('amor de Deus').terms).toEqual(['amor', 'deus']);
  });

  it('aspas pedem a expressão exata, incluindo palavras comuns', () => {
    expect(parseQuery('"luz do mundo"')).toEqual({ terms: ['luz', 'mundo'], phrase: ['luz', 'do', 'mundo'], prefix: null });
    expect(parseQuery('“amor”')).toEqual({ terms: ['amor'], phrase: ['amor'], prefix: null });
    expect(parseQuery('de que').terms).toEqual([]);
  });

  it('interseção e união de listas ordenadas', () => {
    expect(intersectSorted([[1, 3, 5, 7], new Uint32Array([3, 4, 5]), [0, 3, 5, 9]])).toEqual([3, 5]);
    expect(intersectSorted([[1, 2], []])).toEqual([]);
    expect(unionSorted([[5, 1], new Uint32Array([3, 5])])).toEqual([1, 3, 5]);
  });

  it('expressão exata confere a sequência de palavras', () => {
    expect(containsPhrase('Vós sois a luz do mundo.', ['luz', 'do', 'mundo'])).toBe(true);
    expect(containsPhrase('A luz veio ao mundo.', ['luz', 'do', 'mundo'])).toBe(false);
  });

  it('destaca sem alterar o texto original', () => {
    const text = 'Porque Deus amou de tal modo o mundo; Ele é amoroso.';
    const segments = highlightSegments(text, parseQuery('amo'));
    expect(segments.map((s) => s.text).join('')).toBe(text);
    expect(segments.filter((s) => s.hit).map((s) => s.text)).toEqual(['amou', 'amoroso']);
    const phrase = highlightSegments('Vós sois a luz do mundo.', parseQuery('"luz do mundo"'));
    expect(phrase.filter((s) => s.hit).map((s) => s.text)).toEqual(['luz', 'mundo']);
    expect(highlightSegments('Fé e Esperança', parseQuery('esperanca')).find((s) => s.hit)?.text).toBe('Esperança');
  });
});

describe('referências', () => {
  it.each([
    ['João 3:16', { bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 }],
    ['jo 3,16-18', { bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 18 }],
    ['Jo 3.16', { bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 }],
    ['joao 3 16', { bookId: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 }],
    ['1 Cor 13', { bookId: '1cor', chapter: 13 }],
    ['1cor13:4', { bookId: '1cor', chapter: 13, verseStart: 4, verseEnd: 4 }],
    ['I Coríntios 13', { bookId: '1cor', chapter: 13 }],
    ['Salmos 23', { bookId: 'sl', chapter: 23 }],
    ['salmo 23:1', { bookId: 'sl', chapter: 23, verseStart: 1, verseEnd: 1 }],
    ['Gênesis', { bookId: 'gn' }],
    ['Jó 1', { bookId: 'job', chapter: 1 }],
    ['Apocalipse 22:21', { bookId: 'ap', chapter: 22, verseStart: 21, verseEnd: 21 }],
    ['efes 2:8-9', { bookId: 'ef', chapter: 2, verseStart: 8, verseEnd: 9 }],
    ['Mt 5,3–10', { bookId: 'mt', chapter: 5, verseStart: 3, verseEnd: 10 }],
  ])('%s', (input, expected) => {
    expect(parseReference(input)).toEqual(expected);
  });

  it.each(['amor', 'fé', 'esperança', 'amor de Deus', '"luz do mundo"', '', '3:16'])('não confunde "%s" com referência', (input) => {
    expect(parseReference(input)).toBeNull();
  });

  it('converte a numeração hebraica dos Salmos para a da Vulgata (desta tradução)', () => {
    expect(hebrewPsalmToVulgate(23)).toEqual([22]);
    expect(hebrewPsalmToVulgate(1)).toEqual([1]);
    expect(hebrewPsalmToVulgate(10)).toEqual([9]);
    expect(hebrewPsalmToVulgate(51)).toEqual([50]);
    expect(hebrewPsalmToVulgate(115)).toEqual([113]);
    expect(hebrewPsalmToVulgate(116)).toEqual([114, 115]);
    expect(hebrewPsalmToVulgate(147)).toEqual([146, 147]);
    expect(hebrewPsalmToVulgate(150)).toEqual([150]);
    expect(hebrewPsalmToVulgate(151)).toEqual([]);
  });
});
