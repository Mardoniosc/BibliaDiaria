/**
 * Catálogo canônico dos 73 livros da Bíblia Católica.
 *
 * Usado pelo app (navegação instantânea, sem esperar o IndexedDB) e pelo
 * pipeline de dados em Node (`tools/bible`). Por isso este arquivo:
 *   - não importa nada do Angular;
 *   - usa apenas `import type` (compatível com a remoção de tipos do Node).
 *
 * `sourceName` é o nome exatamente como aparece em `biblia.json`;
 * `sourceAbbr` é a abreviação usada em `listalivros.json`.
 * A ordem segue a da fonte, que é a ordem tradicional das Bíblias católicas
 * (1–2 Macabeus logo após Ester).
 */
import type { BookGroup, Testament } from '../models/bible-book.model';

export interface CatalogBook {
  readonly id: string;
  readonly order: number;
  readonly testament: Testament;
  readonly group: BookGroup;
  /** Nome curto usado em referências: "João 3:16". */
  readonly name: string;
  /** Nome completo exibido na navegação. */
  readonly fullName: string;
  readonly abbr: string;
  readonly chapterCount: number;
  readonly sourceName: string;
  readonly sourceAbbr: string;
  /** Formas alternativas aceitas na busca por referência (já normalizadas). */
  readonly aliases: readonly string[];
}

type Row = [
  id: string,
  testament: Testament,
  group: BookGroup,
  name: string,
  fullName: string,
  abbr: string,
  chapters: number,
  sourceName: string,
  sourceAbbr: string,
  aliases?: string[],
];

const ROWS: readonly Row[] = [
  ['gn', 'AT', 'pentateuco', 'Gênesis', 'Gênesis', 'Gn', 50, 'Gênesis', 'Gn', ['gen']],
  ['ex', 'AT', 'pentateuco', 'Êxodo', 'Êxodo', 'Ex', 40, 'Êxodo', 'Ex', ['exo']],
  ['lv', 'AT', 'pentateuco', 'Levítico', 'Levítico', 'Lv', 27, 'Levítico', 'Lv', ['lev']],
  ['nm', 'AT', 'pentateuco', 'Números', 'Números', 'Nm', 36, 'Números', 'Nm', ['num']],
  ['dt', 'AT', 'pentateuco', 'Deuteronômio', 'Deuteronômio', 'Dt', 34, 'Deuteronómio', 'Dt', ['deut', 'deuteronomio']],
  ['js', 'AT', 'historicos', 'Josué', 'Josué', 'Js', 24, 'Livro de Josué', 'Js', ['jos']],
  ['jz', 'AT', 'historicos', 'Juízes', 'Juízes', 'Jz', 21, 'Livro dos Juízes', 'Ju', ['jui', 'jug']],
  ['rt', 'AT', 'historicos', 'Rute', 'Rute', 'Rt', 4, 'Livro de Rute', 'Rt'],
  ['1sm', 'AT', 'historicos', '1 Samuel', 'Primeiro Livro de Samuel', '1Sm', 31, 'Livro Primeiro de Samuel', '1Sm', ['1 sm', '1 sam', '1samuel', 'i samuel']],
  ['2sm', 'AT', 'historicos', '2 Samuel', 'Segundo Livro de Samuel', '2Sm', 24, 'Livro Segundo de Samuel', '2Sm', ['2 sm', '2 sam', '2samuel', 'ii samuel']],
  ['1rs', 'AT', 'historicos', '1 Reis', 'Primeiro Livro dos Reis', '1Rs', 22, 'Livro Primeiro dos Reis', '1Rs', ['1 rs', '1reis', 'i reis']],
  ['2rs', 'AT', 'historicos', '2 Reis', 'Segundo Livro dos Reis', '2Rs', 25, 'Livro Segundo dos Reis', '2Rs', ['2 rs', '2reis', 'ii reis']],
  ['1cr', 'AT', 'historicos', '1 Crônicas', 'Primeiro Livro das Crônicas', '1Cr', 29, 'Livro Primeiro das Crónicas', '1Pa', ['1 cr', '1cronicas', '1 paralipomenos', 'i cronicas']],
  ['2cr', 'AT', 'historicos', '2 Crônicas', 'Segundo Livro das Crônicas', '2Cr', 36, 'Livro Segundo das Crónicas', '2Pa', ['2 cr', '2cronicas', '2 paralipomenos', 'ii cronicas']],
  ['esd', 'AT', 'historicos', 'Esdras', 'Esdras', 'Esd', 10, 'Livro de Esdras', 'Esd', ['ed']],
  ['ne', 'AT', 'historicos', 'Neemias', 'Neemias', 'Ne', 13, 'Livro de Neemias', 'Ne', ['nee']],
  ['tb', 'AT', 'historicos', 'Tobias', 'Tobias', 'Tb', 14, 'Livro de Tobias', 'Tob', ['tob']],
  ['jt', 'AT', 'historicos', 'Judite', 'Judite', 'Jt', 16, 'Livro de Judit', 'Jdi', ['judit', 'jdt']],
  ['est', 'AT', 'historicos', 'Ester', 'Ester', 'Est', 16, 'Livro de Ester', 'Est', ['et']],
  ['1mc', 'AT', 'historicos', '1 Macabeus', 'Primeiro Livro dos Macabeus', '1Mc', 16, 'Livro Primeiro dos Macabeus', '1Ma', ['1 mc', '1 mac', '1macabeus', 'i macabeus']],
  ['2mc', 'AT', 'historicos', '2 Macabeus', 'Segundo Livro dos Macabeus', '2Mc', 15, 'Livro Segundo dos Macabeus', '2Ma', ['2 mc', '2 mac', '2macabeus', 'ii macabeus']],
  ['job', 'AT', 'sapienciais', 'Jó', 'Jó', 'Jó', 42, 'Livro de Job (Jó)', 'Job', ['job']],
  ['sl', 'AT', 'sapienciais', 'Salmos', 'Salmos', 'Sl', 150, 'Salmos', 'Ps', ['salmo', 'sal', 'ps']],
  ['pr', 'AT', 'sapienciais', 'Provérbios', 'Provérbios', 'Pr', 31, 'Livro dos Provérbios', 'Pv', ['prov', 'pv']],
  ['ecl', 'AT', 'sapienciais', 'Eclesiastes', 'Eclesiastes', 'Ecl', 12, 'Livro do Eclesiaste', 'Ees', ['ec', 'eclesiaste', 'coelet', 'qohelet']],
  ['ct', 'AT', 'sapienciais', 'Cântico dos Cânticos', 'Cântico dos Cânticos', 'Ct', 8, 'Cânticos dos Cânticos', 'Cc', ['cantico', 'canticos', 'canticos dos canticos', 'cant']],
  ['sb', 'AT', 'sapienciais', 'Sabedoria', 'Sabedoria', 'Sb', 19, 'Livro da Sabedoria', 'Sa', ['sab']],
  ['eclo', 'AT', 'sapienciais', 'Eclesiástico', 'Eclesiástico (Sirácida)', 'Eclo', 51, 'Eclesiástico', 'Eus', ['siracida', 'sir', 'eclesiastico']],
  ['is', 'AT', 'profeticos', 'Isaías', 'Isaías', 'Is', 66, 'Profecia de Isaías', 'Is', ['isa']],
  ['jr', 'AT', 'profeticos', 'Jeremias', 'Jeremias', 'Jr', 52, 'Profecia de Jeremias', 'Je', ['jer', 'je']],
  ['lm', 'AT', 'profeticos', 'Lamentações', 'Lamentações', 'Lm', 5, 'Trenos ou Lamentações de Jeremias', 'Lm', ['lam', 'trenos']],
  ['br', 'AT', 'profeticos', 'Baruc', 'Baruc', 'Br', 6, 'Profecia de Baruch', 'Ba', ['baruch', 'bar', 'ba']],
  ['ez', 'AT', 'profeticos', 'Ezequiel', 'Ezequiel', 'Ez', 48, 'Profecia de Ezequiel', 'Ez', ['eze']],
  ['dn', 'AT', 'profeticos', 'Daniel', 'Daniel', 'Dn', 14, 'Profecia de Daniel', 'Dn', ['dan']],
  ['os', 'AT', 'profeticos', 'Oseias', 'Oseias', 'Os', 14, 'Oseias', 'Os', ['oseas']],
  ['jl', 'AT', 'profeticos', 'Joel', 'Joel', 'Jl', 3, 'Profecia de Joel', 'Jl'],
  ['am', 'AT', 'profeticos', 'Amós', 'Amós', 'Am', 9, 'Profecia de Amós', 'Am'],
  ['ab', 'AT', 'profeticos', 'Abdias', 'Abdias', 'Ab', 1, 'Profecia de Abdias', 'Ab', ['obadias']],
  ['jn', 'AT', 'profeticos', 'Jonas', 'Jonas', 'Jn', 4, 'Profecia de Jonas', 'Jn', ['jon']],
  ['mq', 'AT', 'profeticos', 'Miqueias', 'Miqueias', 'Mq', 7, 'Profecia de Miqueias', 'Mic', ['miq', 'mic']],
  ['na', 'AT', 'profeticos', 'Naum', 'Naum', 'Na', 3, 'Profecia de Naum', 'Na'],
  ['hab', 'AT', 'profeticos', 'Habacuc', 'Habacuc', 'Hab', 3, 'Profecia de Habucuc', 'Hc', ['hc', 'habacuque']],
  ['sf', 'AT', 'profeticos', 'Sofonias', 'Sofonias', 'Sf', 3, 'Profecia de Sofonias', 'So', ['sof', 'so']],
  ['ag', 'AT', 'profeticos', 'Ageu', 'Ageu', 'Ag', 2, 'Profecia de Ageu', 'Ag'],
  ['zc', 'AT', 'profeticos', 'Zacarias', 'Zacarias', 'Zc', 14, 'Profecia de Zacarias', 'Zc', ['zac']],
  ['ml', 'AT', 'profeticos', 'Malaquias', 'Malaquias', 'Ml', 4, 'Profecia de Malaquias', 'Ml', ['mal']],
  ['mt', 'NT', 'evangelhos', 'Mateus', 'Evangelho segundo São Mateus', 'Mt', 28, 'Evangelho segundo S. Mateus', 'Mt', ['mat', 'sao mateus']],
  ['mc', 'NT', 'evangelhos', 'Marcos', 'Evangelho segundo São Marcos', 'Mc', 16, 'Evangelho segundo S. Marcos', 'Mc', ['mar', 'mr', 'sao marcos']],
  ['lc', 'NT', 'evangelhos', 'Lucas', 'Evangelho segundo São Lucas', 'Lc', 24, 'Evangelho segundo S. Lucas', 'Lc', ['luc', 'lu', 'sao lucas']],
  ['jo', 'NT', 'evangelhos', 'João', 'Evangelho segundo São João', 'Jo', 21, 'Evangelho segundo S. João', 'Jo', ['joa', 'sao joao', 'evangelho de joao']],
  ['at', 'NT', 'atos', 'Atos dos Apóstolos', 'Atos dos Apóstolos', 'At', 28, 'Atos dos Apóstolos', 'Act', ['atos', 'actos', 'act']],
  ['rm', 'NT', 'cartas-paulinas', 'Romanos', 'Carta aos Romanos', 'Rm', 16, 'Epístola aos Romanos', 'Rm', ['rom']],
  ['1cor', 'NT', 'cartas-paulinas', '1 Coríntios', 'Primeira Carta aos Coríntios', '1Cor', 16, 'Primeira Epístola aos Coríntios', '1Co', ['1 cor', '1co', '1 co', '1corintios', 'i corintios']],
  ['2cor', 'NT', 'cartas-paulinas', '2 Coríntios', 'Segunda Carta aos Coríntios', '2Cor', 13, 'Segunda Epístola aos Coríntios', '2Co', ['2 cor', '2co', '2 co', '2corintios', 'ii corintios']],
  ['gl', 'NT', 'cartas-paulinas', 'Gálatas', 'Carta aos Gálatas', 'Gl', 6, 'Epístola aos Galatas', 'Gl', ['gal']],
  ['ef', 'NT', 'cartas-paulinas', 'Efésios', 'Carta aos Efésios', 'Ef', 6, 'Epístola aos Efésios', 'Ef', ['efe']],
  ['fl', 'NT', 'cartas-paulinas', 'Filipenses', 'Carta aos Filipenses', 'Fl', 4, 'Epístola aos Filipenses', 'Fp', ['fp', 'fil', 'flp']],
  ['cl', 'NT', 'cartas-paulinas', 'Colossenses', 'Carta aos Colossenses', 'Cl', 4, 'Epístola aos Colossenses', 'Cl', ['col']],
  ['1ts', 'NT', 'cartas-paulinas', '1 Tessalonicenses', 'Primeira Carta aos Tessalonicenses', '1Ts', 5, 'Primeira Epístola aos Tessalonicenses', '1Ts', ['1 ts', '1tessalonicenses', 'i tessalonicenses']],
  ['2ts', 'NT', 'cartas-paulinas', '2 Tessalonicenses', 'Segunda Carta aos Tessalonicenses', '2Ts', 3, 'Segunda Epístola aos Tessalonicenses', '2Ts', ['2 ts', '2tessalonicenses', 'ii tessalonicenses']],
  ['1tm', 'NT', 'cartas-paulinas', '1 Timóteo', 'Primeira Carta a Timóteo', '1Tm', 6, 'Primeira Epístola a Timóteo', '1Tm', ['1 tm', '1timoteo', 'i timoteo']],
  ['2tm', 'NT', 'cartas-paulinas', '2 Timóteo', 'Segunda Carta a Timóteo', '2Tm', 4, 'Segunda Epístola a Timóteo', '2Tm', ['2 tm', '2timoteo', 'ii timoteo']],
  ['tt', 'NT', 'cartas-paulinas', 'Tito', 'Carta a Tito', 'Tt', 3, 'Epístola a Títo', 'Tt', ['tit']],
  ['fm', 'NT', 'cartas-paulinas', 'Filêmon', 'Carta a Filêmon', 'Fm', 1, 'Epístola a Filémon', 'Fm', ['filemon', 'flm']],
  ['hb', 'NT', 'cartas-paulinas', 'Hebreus', 'Carta aos Hebreus', 'Hb', 13, 'Epístola aos Hebreus', 'Hb', ['heb']],
  ['tg', 'NT', 'cartas-catolicas', 'Tiago', 'Carta de São Tiago', 'Tg', 5, 'Epístola de S. Tiago', 'Tg', ['tia']],
  ['1pd', 'NT', 'cartas-catolicas', '1 Pedro', 'Primeira Carta de São Pedro', '1Pd', 5, 'Primeira Epístola de S. Pedro', '1Pe', ['1 pd', '1pe', '1 pe', '1pedro', 'i pedro']],
  ['2pd', 'NT', 'cartas-catolicas', '2 Pedro', 'Segunda Carta de São Pedro', '2Pd', 3, 'Segunda Epístola de S. Pedro', '2Pe', ['2 pd', '2pe', '2 pe', '2pedro', 'ii pedro']],
  ['1jo', 'NT', 'cartas-catolicas', '1 João', 'Primeira Carta de São João', '1Jo', 5, 'Primeira Epístola de S. João', '1Jo', ['1 jo', '1joao', 'i joao']],
  ['2jo', 'NT', 'cartas-catolicas', '2 João', 'Segunda Carta de São João', '2Jo', 1, 'Segunda Epístolas de S. João', '2Jo', ['2 jo', '2joao', 'ii joao']],
  ['3jo', 'NT', 'cartas-catolicas', '3 João', 'Terceira Carta de São João', '3Jo', 1, 'Terceira Epístolas de S. João', '3Jo', ['3 jo', '3joao', 'iii joao']],
  ['jd', 'NT', 'cartas-catolicas', 'Judas', 'Carta de São Judas', 'Jd', 1, 'Epístola de S. Judas', 'Jda', ['jud', 'jda']],
  ['ap', 'NT', 'apocalipse', 'Apocalipse', 'Apocalipse de São João', 'Ap', 22, 'Apocalipse de S. João', 'Ap', ['apo', 'apoc', 'revelacao']],
];

/** Normaliza texto para comparação: minúsculas, sem acentos, espaços simples. */
export function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ALL_IDS = new Set(ROWS.map((r) => r[0]));

export const BOOK_CATALOG: readonly CatalogBook[] = ROWS.map((r, i) => {
  const [id, testament, group, name, fullName, abbr, chapterCount, sourceName, sourceAbbr, extra = []] = r;
  const aliases = new Set<string>([normalizeForMatch(name), normalizeForMatch(abbr), normalizeForMatch(fullName), id]);
  for (const a of extra) aliases.add(normalizeForMatch(a));
  // Um alias igual ao id de OUTRO livro é descartado (ex.: "Jó" → "jo" pertence a João).
  for (const a of [...aliases]) {
    if (a !== id && ALL_IDS.has(a)) aliases.delete(a);
  }
  return {
    id,
    order: i + 1,
    testament,
    group,
    name,
    fullName,
    abbr,
    chapterCount,
    sourceName,
    sourceAbbr,
    aliases: [...aliases],
  };
});

const BY_ID = new Map(BOOK_CATALOG.map((b) => [b.id, b]));

/** Livro pelo id (`undefined` se não existir). */
export function getCatalogBook(id: string): CatalogBook | undefined {
  return BY_ID.get(id);
}

/** Livro pela posição canônica (1–73). */
export function getCatalogBookByOrder(order: number): CatalogBook | undefined {
  return BOOK_CATALOG[order - 1];
}

export const BOOK_GROUP_LABELS: Record<BookGroup, string> = {
  pentateuco: 'Pentateuco',
  historicos: 'Livros históricos',
  sapienciais: 'Livros sapienciais',
  profeticos: 'Livros proféticos',
  evangelhos: 'Evangelhos',
  atos: 'Atos dos Apóstolos',
  'cartas-paulinas': 'Cartas de São Paulo',
  'cartas-catolicas': 'Cartas católicas',
  apocalipse: 'Apocalipse',
};

export const TESTAMENT_LABELS: Record<Testament, string> = {
  AT: 'Antigo Testamento',
  NT: 'Novo Testamento',
};
