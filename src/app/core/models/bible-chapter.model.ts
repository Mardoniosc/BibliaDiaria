/**
 * Capítulo armazenado (tabela `chapters`, chave composta [bookId+chapter]).
 *
 * `verseNumbers` guarda os números de versículo que realmente existem na
 * tradução. A numeração pode ter lacunas (versículos fundidos na fonte), por
 * isso nunca se deve presumir que o versículo N está no índice N-1.
 */
export interface BibleChapterRecord {
  readonly bookId: string;
  readonly chapter: number;
  readonly verseNumbers: readonly number[];
  /** Nota editorial sobre problemas conhecidos da fonte (ex.: versículos ausentes). */
  readonly note?: string;
}
