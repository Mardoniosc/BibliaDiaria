/** Passagem favorita (tabela `favorites`). */
export interface FavoriteRecord {
  readonly id: string;
  readonly bookId: string;
  readonly chapter: number;
  readonly verseStart: number;
  readonly verseEnd: number;
  /** Cópia do texto no momento em que foi favoritado (exibição e busca rápidas). */
  readonly text: string;
  readonly createdAt: number;
}
