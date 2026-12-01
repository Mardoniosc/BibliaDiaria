import { inject, InjectionToken, Service, signal } from '@angular/core';

import { APP_DB } from '../db/app-db.token';
import type { PassageRef } from '../models/passage-ref.model';
import type { ReadingHistoryRecord, ReadingType } from '../models/reading.model';
import { CLOCK } from '../utils/clock';
import { addDays, dayNumber, localDateKey } from '../utils/date-local';
import { newId } from '../utils/id';

/**
 * Tempo mínimo com a passagem aberta para contar como lida (evita registrar
 * capítulos apenas folheados).
 */
export const READ_DWELL_MS = new InjectionToken<number>('READ_DWELL_MS', {
  providedIn: 'root',
  factory: () => 4000,
});

export const READING_TYPE_LABELS: Record<ReadingType, string> = {
  daily: 'Leitura do dia',
  random: 'Aleatória',
  manual: 'Escolhida',
};

export interface ReadingStats {
  /** Dias consecutivos com leitura, terminando hoje (ou ontem, se ainda não leu hoje). */
  readonly currentStreak: number;
  readonly longestStreak: number;
  /** Dias distintos com pelo menos uma leitura. */
  readonly totalDays: number;
  /** Passagens lidas (registros do histórico). */
  readonly totalReadings: number;
  readonly readToday: boolean;
}

export const EMPTY_STATS: ReadingStats = {
  currentStreak: 0,
  longestStreak: 0,
  totalDays: 0,
  totalReadings: 0,
  readToday: false,
};

/**
 * Estatísticas a partir das datas locais (YYYY-MM-DD) do histórico.
 * Várias leituras no mesmo dia contam como um único dia.
 */
export function computeStats(dates: readonly string[], today: string): ReadingStats {
  const days = new Set(dates);
  const readToday = days.has(today);
  let currentStreak = 0;
  let cursor = readToday ? today : addDays(today, -1);
  while (days.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }
  const sorted = [...days].map(dayNumber).sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  sorted.forEach((d, i) => {
    run = i > 0 && d === sorted[i - 1] + 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
  });
  return { currentStreak, longestStreak, totalDays: days.size, totalReadings: dates.length, readToday };
}

function sameVerses(r: ReadingHistoryRecord, ref: PassageRef): boolean {
  return r.verseStart === ref.verseStart && (r.verseEnd ?? r.verseStart) === (ref.verseEnd ?? ref.verseStart);
}

/** Histórico de leituras (tabela `reading_history`), só no dispositivo. */
@Service()
export class ReadingHistoryService {
  private readonly db = inject(APP_DB);
  private readonly clock = inject(CLOCK);
  private readonly dwellMs = inject(READ_DWELL_MS);
  private readonly revision = signal(0);

  /** Muda a cada gravação; telas o usam para recarregar. */
  readonly changes = this.revision.asReadonly();

  /** Avisa as telas de que os dados mudaram por fora (ex.: restauração de backup). */
  notifyChanged(): void {
    this.revision.update((n) => n + 1);
  }

  today(): string {
    return localDateKey(new Date(this.clock()));
  }

  /**
   * Registra uma leitura. A mesma passagem, do mesmo tipo, lida de novo no
   * mesmo dia só atualiza o horário (não conta duas vezes).
   */
  async record(ref: PassageRef, readingType: ReadingType): Promise<ReadingHistoryRecord> {
    const timestamp = this.clock();
    const date = localDateKey(new Date(timestamp));
    const existing = await this.db.reading_history
      .where('[bookId+chapter]')
      .equals([ref.bookId, ref.chapter])
      .filter((r) => r.date === date && r.readingType === readingType && sameVerses(r, ref))
      .first();
    let record: ReadingHistoryRecord;
    if (existing) {
      record = { ...existing, timestamp };
      await this.db.reading_history.put(record);
    } else {
      record = {
        id: newId(),
        date,
        timestamp,
        bookId: ref.bookId,
        chapter: ref.chapter,
        ...(ref.verseStart !== undefined ? { verseStart: ref.verseStart, verseEnd: ref.verseEnd ?? ref.verseStart } : {}),
        readingType,
      };
      await this.db.reading_history.add(record);
    }
    this.revision.update((n) => n + 1);
    return record;
  }

  /**
   * Registra a leitura depois que a passagem ficou aberta por `READ_DWELL_MS`.
   * Retorna uma função que cancela o registro (ao sair da tela antes disso).
   */
  track(ref: PassageRef, readingType: ReadingType, onRecorded?: (r: ReadingHistoryRecord) => void): () => void {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      this.record(ref, readingType).then(
        (r) => !cancelled && onRecorded?.(r),
        () => undefined,
      );
    }, this.dwellMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }

  /** Histórico em ordem cronológica inversa (mais recente primeiro). */
  async list(limit?: number): Promise<ReadingHistoryRecord[]> {
    const query = this.db.reading_history.orderBy('timestamp').reverse();
    return limit ? query.limit(limit).toArray() : query.toArray();
  }

  async stats(): Promise<ReadingStats> {
    const dates = (await this.db.reading_history.orderBy('date').keys()) as string[];
    return computeStats(dates, this.today());
  }

  /** A leitura do tipo indicado já foi registrada hoje? */
  async hasReadToday(readingType: ReadingType): Promise<boolean> {
    const today = this.today();
    return (await this.db.reading_history.where('date').equals(today).filter((r) => r.readingType === readingType).count()) > 0;
  }
}
