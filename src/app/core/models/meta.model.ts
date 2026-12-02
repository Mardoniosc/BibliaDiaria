/** Registro chave/valor de controle interno (tabela `meta`). */
export interface MetaRecord<T = unknown> {
  readonly key: string;
  readonly value: T;
}

/** Chaves conhecidas da tabela `meta`. */
export const META_KEYS = {
  /** Gravado SOMENTE após importação e verificação completas da Bíblia (BibleReadyInfo). */
  bibleReady: 'bibleReady',
  /** Progresso da importação (permite retomar uma instalação interrompida). */
  bibleImportState: 'bibleImportState',
  /** Último ponto de leitura (ReadingPosition). */
  lastPosition: 'lastPosition',
  /** Últimas passagens sorteadas (slugs), para evitar repetições seguidas. */
  recentRandom: 'recentRandom',
  /** Índice de busca construído para uma versão dos dados (SearchIndexInfo). */
  searchIndex: 'searchIndex',
  /** Data (YYYY-MM-DD) do último lembrete diário exibido (também gravada pelo Service Worker). */
  lastReminder: 'lastReminder',
  /** Última lista de arquivos pré-carregados pelo Service Worker (para conferir o cache sem internet). */
  appShellUrls: 'appShellUrls',
} as const;

/** Resumo do índice de busca (gravado só depois de concluído). */
export interface SearchIndexInfo {
  readonly dataVersion: string;
  readonly terms: number;
  readonly postings: number;
  readonly builtAt: number;
}

/** Resumo da Bíblia instalada e verificada no dispositivo. */
export interface BibleReadyInfo {
  readonly dataVersion: string;
  readonly verifiedAt: number;
  readonly books: number;
  readonly chapters: number;
  readonly verses: number;
  readonly bytes: number;
}

export interface BibleImportState {
  readonly dataVersion: string;
  readonly importedBooks: readonly string[];
}

/** Posição de leitura para retomada. */
export interface ReadingPosition {
  readonly bookId: string;
  readonly chapter: number;
  readonly verse: number;
  readonly updatedAt: number;
}
