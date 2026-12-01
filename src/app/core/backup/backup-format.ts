/**
 * Formato do backup dos dados pessoais e validação da importação.
 *
 * A Bíblia NÃO entra no backup (vem dos arquivos do app). Cada registro
 * importado é reconstruído campo a campo, validado contra o catálogo de
 * livros e limitado em tamanho; campos desconhecidos são descartados (inclui
 * chaves como "__proto__"). Registros inválidos são ignorados e contados.
 */
import { getCatalogBook } from '../data/book-catalog';
import type { AnnotationRecord } from '../models/annotation.model';
import type { FavoriteRecord } from '../models/favorite.model';
import type { ReadingPosition } from '../models/meta.model';
import type { PassageRef } from '../models/passage-ref.model';
import type { DailyReadingRecord, ReadingHistoryRecord, ReadingType } from '../models/reading.model';
import { sanitizeSettings, type UserSettings } from '../models/user-settings.model';

export const BACKUP_FORMAT = 'biblia-diaria-backup';
export const BACKUP_VERSION = 1;
/** Tamanho máximo aceito para o arquivo de backup. */
export const BACKUP_MAX_BYTES = 20 * 1024 * 1024;
const MAX_ITEMS = 100_000;
const MAX_TEXT = 20_000;
const MAX_NOTE = 5_000;
/** Datas aceitas: 2000–2100 (protege contra números absurdos). */
const MIN_TS = Date.UTC(2000, 0, 1);
const MAX_TS = Date.UTC(2100, 0, 1);

export interface BackupData {
  readonly favorites: FavoriteRecord[];
  readonly annotations: AnnotationRecord[];
  readonly readingHistory: ReadingHistoryRecord[];
  readonly dailyReadings: DailyReadingRecord[];
  readonly settings: UserSettings | null;
  readonly readingPosition: ReadingPosition | null;
}

export interface BackupFile {
  readonly format: typeof BACKUP_FORMAT;
  readonly version: number;
  readonly exportedAt: string;
  readonly app: { readonly name: string; readonly bibleDataVersion: string | null };
  readonly data: BackupData;
}

export interface BackupSummary {
  readonly favorites: number;
  readonly annotations: number;
  readonly readingHistory: number;
  readonly dailyReadings: number;
  readonly settings: boolean;
  readonly readingPosition: boolean;
}

export type BackupValidation =
  | { readonly ok: true; readonly backup: BackupFile; readonly summary: BackupSummary; readonly ignored: number }
  | { readonly ok: false; readonly error: string };

export function summarize(data: BackupData): BackupSummary {
  return {
    favorites: data.favorites.length,
    annotations: data.annotations.length,
    readingHistory: data.readingHistory.length,
    dailyReadings: data.dailyReadings.length,
    settings: data.settings !== null,
    readingPosition: data.readingPosition !== null,
  };
}

// --- validadores de campos -----------------------------------------------------

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isTs = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= MIN_TS && v <= MAX_TS;
const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

function isDateKey(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d && y >= 2000 && y <= 2100;
}

function chapterOk(bookId: unknown, chapter: unknown): bookId is string {
  const book = typeof bookId === 'string' ? getCatalogBook(bookId) : undefined;
  return !!book && isInt(chapter, 1, book.chapterCount);
}

function rangeOk(start: unknown, end: unknown): boolean {
  return isInt(start, 1, 999) && isInt(end, 1, 999) && (start as number) <= (end as number);
}

function cleanFavorite(v: unknown): FavoriteRecord | null {
  if (!isRecord(v) || !isId(v['id']) || !chapterOk(v['bookId'], v['chapter']) || !rangeOk(v['verseStart'], v['verseEnd'])) return null;
  if (!isText(v['text'], MAX_TEXT) || !isTs(v['createdAt'])) return null;
  return {
    id: v['id'],
    bookId: v['bookId'],
    chapter: v['chapter'] as number,
    verseStart: v['verseStart'] as number,
    verseEnd: v['verseEnd'] as number,
    text: v['text'],
    createdAt: v['createdAt'],
  };
}

function cleanAnnotation(v: unknown): AnnotationRecord | null {
  if (!isRecord(v) || !isId(v['id']) || !chapterOk(v['bookId'], v['chapter']) || !rangeOk(v['verseStart'], v['verseEnd'])) return null;
  if (!isText(v['content'], MAX_NOTE) || !(v['content'] as string).trim() || !isTs(v['createdAt']) || !isTs(v['updatedAt'])) return null;
  return {
    id: v['id'],
    bookId: v['bookId'],
    chapter: v['chapter'] as number,
    verseStart: v['verseStart'] as number,
    verseEnd: v['verseEnd'] as number,
    content: (v['content'] as string).trim(),
    createdAt: v['createdAt'],
    updatedAt: v['updatedAt'],
  };
}

const READING_TYPES: readonly ReadingType[] = ['daily', 'random', 'manual'];

function cleanHistory(v: unknown): ReadingHistoryRecord | null {
  if (!isRecord(v) || !isId(v['id']) || !isDateKey(v['date']) || !isTs(v['timestamp'])) return null;
  if (!chapterOk(v['bookId'], v['chapter']) || !READING_TYPES.includes(v['readingType'] as ReadingType)) return null;
  const hasRange = v['verseStart'] !== undefined || v['verseEnd'] !== undefined;
  if (hasRange && !rangeOk(v['verseStart'], v['verseEnd'])) return null;
  return {
    id: v['id'],
    date: v['date'],
    timestamp: v['timestamp'],
    bookId: v['bookId'],
    chapter: v['chapter'] as number,
    ...(hasRange ? { verseStart: v['verseStart'] as number, verseEnd: v['verseEnd'] as number } : {}),
    readingType: v['readingType'] as ReadingType,
  };
}

function cleanRef(v: unknown): PassageRef | null {
  if (!isRecord(v) || !chapterOk(v['bookId'], v['chapter'])) return null;
  const hasRange = v['verseStart'] !== undefined || v['verseEnd'] !== undefined;
  if (hasRange && !rangeOk(v['verseStart'], v['verseEnd'])) return null;
  return {
    bookId: v['bookId'],
    chapter: v['chapter'] as number,
    ...(hasRange ? { verseStart: v['verseStart'] as number, verseEnd: v['verseEnd'] as number } : {}),
  };
}

function cleanDaily(v: unknown): DailyReadingRecord | null {
  if (!isRecord(v) || !isDateKey(v['date']) || !isInt(v['planVersion'], 0, 10_000)) return null;
  const ref = cleanRef(v['ref']);
  return ref ? { date: v['date'], ref, planVersion: v['planVersion'] as number } : null;
}

function cleanPosition(v: unknown): ReadingPosition | null {
  if (!isRecord(v) || !chapterOk(v['bookId'], v['chapter']) || !isInt(v['verse'], 1, 999) || !isTs(v['updatedAt'])) return null;
  return { bookId: v['bookId'], chapter: v['chapter'] as number, verse: v['verse'] as number, updatedAt: v['updatedAt'] };
}

/** Valida um backup já interpretado (JSON.parse). */
export function validateBackup(raw: unknown): BackupValidation {
  if (!isRecord(raw)) return { ok: false, error: 'O arquivo não é um backup da Bíblia Diária.' };
  if (raw['format'] !== BACKUP_FORMAT) return { ok: false, error: 'O arquivo não é um backup da Bíblia Diária.' };
  if (!isInt(raw['version'], 1, 1_000)) return { ok: false, error: 'Versão do backup inválida.' };
  if ((raw['version'] as number) > BACKUP_VERSION) {
    return { ok: false, error: 'Este backup foi criado por uma versão mais nova do aplicativo. Atualize o app e tente de novo.' };
  }
  const data = raw['data'];
  if (!isRecord(data)) return { ok: false, error: 'O backup não contém dados.' };

  let ignored = 0;
  const list = <T>(key: string, clean: (v: unknown) => T | null): T[] | null => {
    const value = data[key];
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > MAX_ITEMS) return null;
    const out: T[] = [];
    for (const item of value) {
      const c = clean(item);
      if (c) out.push(c);
      else ignored++;
    }
    return out;
  };
  const favorites = list('favorites', cleanFavorite);
  const annotations = list('annotations', cleanAnnotation);
  const readingHistory = list('readingHistory', cleanHistory);
  const dailyReadings = list('dailyReadings', cleanDaily);
  if (!favorites || !annotations || !readingHistory || !dailyReadings) {
    return { ok: false, error: 'O backup tem uma estrutura inválida ou grande demais.' };
  }
  const settings = isRecord(data['settings']) ? sanitizeSettings(data['settings']) : null;
  let readingPosition: ReadingPosition | null = null;
  if (data['readingPosition'] != null) {
    readingPosition = cleanPosition(data['readingPosition']);
    if (!readingPosition) ignored++;
  }
  const app = isRecord(raw['app']) ? raw['app'] : {};
  const clean: BackupData = { favorites, annotations, readingHistory, dailyReadings, settings, readingPosition };
  const backup: BackupFile = {
    format: BACKUP_FORMAT,
    version: raw['version'] as number,
    exportedAt: typeof raw['exportedAt'] === 'string' && raw['exportedAt'].length <= 40 ? raw['exportedAt'] : '',
    app: {
      name: 'Bíblia Diária',
      bibleDataVersion: typeof app['bibleDataVersion'] === 'string' && app['bibleDataVersion'].length <= 64 ? app['bibleDataVersion'] : null,
    },
    data: clean,
  };
  return { ok: true, backup, summary: summarize(clean), ignored };
}

/** Lê o texto de um arquivo de backup (tamanho já conferido). */
export function parseBackupText(text: string): BackupValidation {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }
  return validateBackup(raw);
}
