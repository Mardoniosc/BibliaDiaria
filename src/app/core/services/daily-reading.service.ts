import { inject, Service } from '@angular/core';

import { DAILY_PLAN, DAILY_PLAN_VERSION } from '../data/daily-plan';
import { APP_DB } from '../db/app-db.token';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import type { PassageRef } from '../models/passage-ref.model';
import type { DailyReadingRecord } from '../models/reading.model';
import { CLOCK } from '../utils/clock';
import { parseCompactRef } from '../utils/compact-ref';
import { dayNumber, localDateKey } from '../utils/date-local';
import { BibleDataService } from './bible-data.service';

/** Índice da programação para uma data YYYY-MM-DD (determinístico). */
export function dailyPlanIndex(dateKey: string, length = DAILY_PLAN.length): number {
  return ((dayNumber(dateKey) % length) + length) % length;
}

/** Passagem da programação para uma data (sem consultar o banco). */
export function dailyPlanRef(dateKey: string): PassageRef {
  const ref = parseCompactRef(DAILY_PLAN[dailyPlanIndex(dateKey)][0]);
  // A programação é validada no build; chegar aqui indica arquivo corrompido.
  if (!ref) throw new Error(`Programação diária inválida em ${dateKey}`);
  return ref;
}

export interface DailyReading {
  readonly date: string;
  readonly ref: PassageRef;
  readonly verses: readonly BibleVerseRecord[];
}

/**
 * Leitura do dia. A passagem vem da programação curada e fica gravada em
 * `daily_readings` na primeira consulta do dia, então permanece a mesma
 * durante todo o dia, mesmo que a programação mude numa atualização.
 */
@Service()
export class DailyReadingService {
  private readonly db = inject(APP_DB);
  private readonly data = inject(BibleDataService);
  private readonly clock = inject(CLOCK);

  todayKey(): string {
    return localDateKey(new Date(this.clock()));
  }

  /** Referência da leitura de uma data (gravada na primeira consulta). */
  async refFor(dateKey: string): Promise<PassageRef> {
    const saved = await this.db.daily_readings.get(dateKey);
    if (saved) return saved.ref;
    const record: DailyReadingRecord = { date: dateKey, ref: dailyPlanRef(dateKey), planVersion: DAILY_PLAN_VERSION };
    // `add` falha se outra aba gravou primeiro: nesse caso vale o que já está gravado.
    try {
      await this.db.daily_readings.add(record);
      return record.ref;
    } catch {
      return (await this.db.daily_readings.get(dateKey))?.ref ?? record.ref;
    }
  }

  /** Leitura de hoje com o texto (versículos vazios se a Bíblia não estiver instalada). */
  async today(): Promise<DailyReading> {
    const date = this.todayKey();
    const ref = await this.refFor(date);
    return { date, ref, verses: await this.data.getPassage(ref) };
  }
}
