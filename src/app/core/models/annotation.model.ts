/** Anotação pessoal (tabela `annotations`). Fica apenas no dispositivo. */
export interface AnnotationRecord {
  readonly id: string;
  readonly bookId: string;
  readonly chapter: number;
  readonly verseStart: number;
  readonly verseEnd: number;
  readonly content: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}
