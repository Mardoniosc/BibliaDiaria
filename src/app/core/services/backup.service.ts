import { inject, Service } from '@angular/core';

import { BACKUP_MAX_BYTES, type BackupFile, type BackupValidation, parseBackupText, summarize } from '../backup/backup-format';
import { createBackup, restoreBackup, type RestoreMode, type RestoreResult } from '../backup/backup-store';
import { APP_DB } from '../db/app-db.token';
import { CLOCK } from '../utils/clock';
import { localDateKey } from '../utils/date-local';
import { AnnotationsService } from './annotations.service';
import { BibleReaderService } from './bible-reader.service';
import { FavoritesService } from './favorites.service';
import { ReadingHistoryService } from './reading-history.service';
import { SettingsService } from './settings.service';

/** Backup e restauração dos dados pessoais (favoritos, histórico, anotações, configurações). */
@Service()
export class BackupService {
  private readonly db = inject(APP_DB);
  private readonly clock = inject(CLOCK);
  private readonly favorites = inject(FavoritesService);
  private readonly annotations = inject(AnnotationsService);
  private readonly history = inject(ReadingHistoryService);
  private readonly settings = inject(SettingsService);
  private readonly reader = inject(BibleReaderService);

  /** Gera o arquivo JSON do backup (a Bíblia não entra: vem com o app). */
  async export(): Promise<{ file: File; backup: BackupFile }> {
    await this.reader.flush();
    const now = new Date(this.clock());
    const backup = await createBackup(this.db, now);
    const file = new File([JSON.stringify(backup, null, 1)], `biblia-diaria-backup-${localDateKey(now)}.json`, {
      type: 'application/json',
    });
    return { file, backup };
  }

  summary(backup: BackupFile) {
    return summarize(backup.data);
  }

  /** Lê e valida um arquivo escolhido pelo usuário (não grava nada). */
  async read(file: File): Promise<BackupValidation> {
    if (file.size > BACKUP_MAX_BYTES) {
      return { ok: false, error: 'O arquivo é grande demais para ser um backup da Bíblia Diária.' };
    }
    try {
      return parseBackupText(await file.text());
    } catch {
      return { ok: false, error: 'Não foi possível ler o arquivo.' };
    }
  }

  /** Restaura um backup validado e atualiza as telas. */
  async restore(backup: BackupFile, mode: RestoreMode): Promise<RestoreResult> {
    await this.reader.flush();
    const result = await restoreBackup(this.db, backup, mode);
    await Promise.all([this.settings.reload(), this.reader.reload()]);
    this.favorites.notifyChanged();
    this.annotations.notifyChanged();
    this.history.notifyChanged();
    return result;
  }
}
