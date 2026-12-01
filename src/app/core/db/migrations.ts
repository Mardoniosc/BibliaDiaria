import type Dexie from 'dexie';

/**
 * Histórico de esquemas do IndexedDB.
 *
 * Regras de versionamento:
 *  1. Nunca altere uma versão já publicada; acrescente uma nova entrada.
 *  2. Cada versão declara o esquema COMPLETO das tabelas (Dexie compara as versões).
 *  3. Transformações de dados vão em `upgrade` e precisam de teste em `app-db.spec.ts`.
 *  4. Os dados da Bíblia (books/chapters/verses/search_index) são reimportáveis;
 *     dados pessoais (favorites, reading_history, annotations, settings) nunca
 *     podem ser apagados por uma migração.
 */
export interface SchemaVersion {
  readonly version: number;
  readonly stores: Record<string, string | null>;
  readonly upgrade?: Parameters<ReturnType<Dexie['version']>['upgrade']>[0];
}

export const SCHEMA_VERSIONS: readonly SchemaVersion[] = [
  {
    version: 1,
    stores: {
      // Bíblia (reimportável a partir de public/bible)
      books: 'id, order, testament',
      chapters: '[bookId+chapter], bookId',
      verses: 'vid, [bookId+chapter]',
      search_index: 'token',
      // Dados pessoais
      favorites: 'id, [bookId+chapter+verseStart], bookId, createdAt',
      reading_history: 'id, date, timestamp, [bookId+chapter], readingType',
      annotations: 'id, [bookId+chapter+verseStart], bookId, updatedAt',
      daily_readings: 'date',
      settings: 'id',
      // Controle interno
      meta: 'key',
    },
  },
];

export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSIONS[SCHEMA_VERSIONS.length - 1].version;

/** Registra todas as versões de esquema numa instância Dexie. */
export function applySchemaVersions(db: Dexie): void {
  for (const schema of SCHEMA_VERSIONS) {
    const v = db.version(schema.version).stores(schema.stores);
    if (schema.upgrade) {
      v.upgrade(schema.upgrade);
    }
  }
}
