import { PassageRef } from './passage-ref.model';

export type ReadingType = 'daily' | 'random' | 'manual';

/** Registro do histórico de leituras (tabela `reading_history`). */
export interface ReadingHistoryRecord {
  readonly id: string;
  /** Data local no formato YYYY-MM-DD (base para a sequência de dias). */
  readonly date: string;
  /** Instante exato (epoch ms). */
  readonly timestamp: number;
  readonly bookId: string;
  readonly chapter: number;
  readonly verseStart?: number;
  readonly verseEnd?: number;
  readonly readingType: ReadingType;
}

/** Leitura do dia fixada para uma data (tabela `daily_readings`). */
export interface DailyReadingRecord {
  /** YYYY-MM-DD local. */
  readonly date: string;
  readonly ref: PassageRef;
  /** Versão da programação usada para escolher a passagem. */
  readonly planVersion: number;
}
