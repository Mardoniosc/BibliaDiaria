/** Testamento: Antigo (AT) ou Novo (NT). */
export type Testament = 'AT' | 'NT';

/** Agrupamento tradicional dos livros, usado na navegação. */
export type BookGroup =
  | 'pentateuco'
  | 'historicos'
  | 'sapienciais'
  | 'profeticos'
  | 'evangelhos'
  | 'atos'
  | 'cartas-paulinas'
  | 'cartas-catolicas'
  | 'apocalipse';

/** Livro bíblico conforme armazenado no IndexedDB (tabela `books`). */
export interface BibleBook {
  /** Identificador estável e curto, ex.: `gn`, `jo`, `sl`. */
  readonly id: string;
  /** Posição canônica (1–73). */
  readonly order: number;
  readonly testament: Testament;
  readonly group: BookGroup;
  /** Nome de exibição, ex.: "Evangelho de João". */
  readonly name: string;
  /** Abreviação de exibição, ex.: "Jo". */
  readonly abbr: string;
  readonly chapterCount: number;
  readonly verseCount: number;
}
