/** Registro chave/valor de controle interno (tabela `meta`). */
export interface MetaRecord<T = unknown> {
  readonly key: string;
  readonly value: T;
}

/** Chaves conhecidas da tabela `meta`. */
export const META_KEYS = {
  /** true somente após importação e verificação completas da Bíblia. */
  bibleReady: 'bibleReady',
  /** Versão dos dados bíblicos importados (manifest.version). */
  bibleDataVersion: 'bibleDataVersion',
  /** Livros já importados (permite retomar uma instalação interrompida). */
  importedBooks: 'importedBooks',
  /** Último ponto de leitura (bookId, chapter, verse). */
  lastPosition: 'lastPosition',
} as const;
