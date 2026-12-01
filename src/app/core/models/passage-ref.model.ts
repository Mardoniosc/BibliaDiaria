/**
 * Referência a uma passagem. `verseStart`/`verseEnd` ausentes = capítulo inteiro.
 * Os números de versículo seguem a numeração real da tradução.
 */
export interface PassageRef {
  readonly bookId: string;
  readonly chapter: number;
  readonly verseStart?: number;
  readonly verseEnd?: number;
}
