/**
 * Exportação e restauração do backup no IndexedDB (sem Angular).
 */
import type { AppDb } from '../db/app-db';
import { type BibleReadyInfo, META_KEYS, type ReadingPosition } from '../models/meta.model';
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupFile, summarize, type BackupSummary } from './backup-format';

export type RestoreMode = 'merge' | 'replace';

export interface RestoreResult {
  readonly mode: RestoreMode;
  /** Registros gravados (novos ou substituídos). */
  readonly written: BackupSummary;
}

export async function createBackup(db: AppDb, now: Date): Promise<BackupFile> {
  const [favorites, annotations, readingHistory, dailyReadings, settings, position, bible] = await Promise.all([
    db.favorites.toArray(),
    db.annotations.toArray(),
    db.reading_history.toArray(),
    db.daily_readings.toArray(),
    db.settings.get('user'),
    db.meta.get(META_KEYS.lastPosition),
    db.meta.get(META_KEYS.bibleReady),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    app: { name: 'Bíblia Diária', bibleDataVersion: (bible?.value as BibleReadyInfo | undefined)?.dataVersion ?? null },
    data: {
      favorites,
      annotations,
      readingHistory,
      dailyReadings,
      settings: settings ?? null,
      readingPosition: (position?.value as ReadingPosition | undefined) ?? null,
    },
  };
}

/**
 * Restaura um backup JÁ VALIDADO.
 *  - merge: acrescenta o que não existe; nada que já está no aparelho é
 *    apagado (anotação com o mesmo id: fica a editada mais recentemente;
 *    favorito do mesmo trecho: fica o existente). Configurações não mudam.
 *  - replace: apaga favoritos, anotações, histórico e leituras do dia e grava
 *    os do backup; substitui também as configurações e a posição de leitura.
 * Tudo numa única transação: ou restaura tudo, ou nada.
 */
export async function restoreBackup(db: AppDb, backup: BackupFile, mode: RestoreMode): Promise<RestoreResult> {
  const d = backup.data;
  let favorites = d.favorites;
  let annotations = d.annotations;
  let readingHistory = d.readingHistory;
  let dailyReadings = d.dailyReadings;
  let settings = d.settings;
  let readingPosition = d.readingPosition;

  await db.transaction('rw', [db.favorites, db.annotations, db.reading_history, db.daily_readings, db.settings, db.meta], async () => {
    if (mode === 'replace') {
      await Promise.all([db.favorites.clear(), db.annotations.clear(), db.reading_history.clear(), db.daily_readings.clear()]);
    } else {
      const existingFav = await db.favorites.toArray();
      const favKeys = new Set(existingFav.map((f) => `${f.bookId}|${f.chapter}|${f.verseStart}|${f.verseEnd}`));
      const favIds = new Set(existingFav.map((f) => f.id));
      favorites = favorites.filter((f) => !favIds.has(f.id) && !favKeys.has(`${f.bookId}|${f.chapter}|${f.verseStart}|${f.verseEnd}`));

      const existingNotes = new Map((await db.annotations.toArray()).map((a) => [a.id, a]));
      annotations = annotations.filter((a) => {
        const current = existingNotes.get(a.id);
        return !current || a.updatedAt > current.updatedAt;
      });

      const historyIds = new Set(await db.reading_history.toCollection().primaryKeys());
      readingHistory = readingHistory.filter((h) => !historyIds.has(h.id));
      const dailyDates = new Set(await db.daily_readings.toCollection().primaryKeys());
      dailyReadings = dailyReadings.filter((r) => !dailyDates.has(r.date));
      settings = null;
      if (await db.meta.get(META_KEYS.lastPosition)) readingPosition = null;
    }
    await db.favorites.bulkPut(favorites);
    await db.annotations.bulkPut(annotations);
    await db.reading_history.bulkPut(readingHistory);
    await db.daily_readings.bulkPut(dailyReadings);
    if (settings) await db.settings.put(settings);
    if (readingPosition) await db.meta.put({ key: META_KEYS.lastPosition, value: readingPosition });
    else if (mode === 'replace') await db.meta.delete(META_KEYS.lastPosition);
  });

  return { mode, written: summarize({ favorites, annotations, readingHistory, dailyReadings, settings, readingPosition }) };
}
