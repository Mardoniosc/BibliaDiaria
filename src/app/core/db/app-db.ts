import { InjectionToken } from '@angular/core';
import Dexie, { type EntityTable, type Table } from 'dexie';

import type { AnnotationRecord } from '../models/annotation.model';
import type { BibleBook } from '../models/bible-book.model';
import type { BibleChapterRecord } from '../models/bible-chapter.model';
import type { BibleVerseRecord, SearchTokenRecord } from '../models/bible-verse.model';
import type { FavoriteRecord } from '../models/favorite.model';
import type { MetaRecord } from '../models/meta.model';
import type { DailyReadingRecord, ReadingHistoryRecord } from '../models/reading.model';
import type { UserSettings } from '../models/user-settings.model';
import { applySchemaVersions } from './migrations';

export const DEFAULT_DB_NAME = 'biblia-diaria';

/** Tabelas de dados pessoais (incluídas no backup). */
export const PERSONAL_TABLES = ['favorites', 'reading_history', 'annotations', 'settings', 'daily_readings'] as const;

/** Tabelas da Bíblia (reimportáveis; fora do backup). */
export const BIBLE_TABLES = ['books', 'chapters', 'verses', 'search_index'] as const;

/**
 * Banco local da aplicação (IndexedDB via Dexie).
 * Pode ser instanciado tanto na thread principal quanto em Web Workers.
 */
export class AppDb extends Dexie {
  books!: EntityTable<BibleBook, 'id'>;
  chapters!: Table<BibleChapterRecord, [string, number]>;
  verses!: EntityTable<BibleVerseRecord, 'vid'>;
  search_index!: EntityTable<SearchTokenRecord, 'token'>;
  favorites!: EntityTable<FavoriteRecord, 'id'>;
  reading_history!: EntityTable<ReadingHistoryRecord, 'id'>;
  annotations!: EntityTable<AnnotationRecord, 'id'>;
  daily_readings!: EntityTable<DailyReadingRecord, 'date'>;
  settings!: EntityTable<UserSettings, 'id'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name: string = DEFAULT_DB_NAME, options?: ConstructorParameters<typeof Dexie>[1]) {
    super(name, options);
    applySchemaVersions(this);
  }
}

/** Instância única do banco, injetável (substituível em testes). */
export const APP_DB = new InjectionToken<AppDb>('APP_DB', {
  providedIn: 'root',
  factory: () => new AppDb(),
});
