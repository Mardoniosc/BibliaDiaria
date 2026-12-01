import { Component, inject, signal } from '@angular/core';

import type { BackupFile, BackupSummary } from '../../core/backup/backup-format';
import type { RestoreMode } from '../../core/backup/backup-store';
import { BackupService } from '../../core/services/backup.service';
import { downloadFile } from '../../core/utils/download';
import { AppIcon } from '../../shared/components/icon';
import { DialogsService } from '../../shared/dialogs/dialogs.service';

function describe(s: BackupSummary): string {
  const parts = [
    `${s.favorites} ${s.favorites === 1 ? 'favorito' : 'favoritos'}`,
    `${s.annotations} ${s.annotations === 1 ? 'anotação' : 'anotações'}`,
    `${s.readingHistory} ${s.readingHistory === 1 ? 'leitura no histórico' : 'leituras no histórico'}`,
    `${s.dailyReadings} ${s.dailyReadings === 1 ? 'leitura do dia' : 'leituras do dia'}`,
  ];
  if (s.settings) parts.push('configurações');
  return parts.join(', ');
}

/** Exportar e importar o backup dos dados pessoais. */
@Component({
  selector: 'app-backup-settings',
  imports: [AppIcon],
  template: `
    <section class="card space-y-4 p-5" aria-labelledby="backup-titulo">
      <h2 id="backup-titulo" class="font-semibold text-ink">Backup e restauração</h2>
      <p class="text-sm text-muted">
        Favoritos, anotações, histórico e configurações ficam só neste aparelho. Exporte um backup para guardar
        ou levar para outro aparelho. A Bíblia não entra no backup: ela vem com o aplicativo.
      </p>

      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn-primary" (click)="export()" [disabled]="busy()" data-testid="backup-export">
          <app-icon name="download" [size]="18" /> Exportar backup
        </button>
        <label
          class="btn-secondary cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
          data-testid="backup-import-label"
        >
          <app-icon name="cloud-download" [size]="18" /> Importar backup
          <input
            type="file"
            accept=".json,application/json"
            class="sr-only"
            (change)="choose($event)"
            data-testid="backup-file"
          />
        </label>
      </div>

      @if (error()) {
        <p class="rounded-xl bg-danger/10 p-3 text-sm text-ink" role="alert" data-testid="backup-error">{{ error() }}</p>
      }

      @if (pending(); as p) {
        <div class="rounded-xl border border-line bg-surface-2 p-4" data-testid="backup-preview">
          <p class="font-semibold text-ink">Backup {{ p.date ? 'de ' + p.date : '' }}</p>
          <p class="mt-1 text-sm text-ink" data-testid="backup-summary">Contém: {{ p.description }}.</p>
          @if (p.ignored > 0) {
            <p class="mt-1 text-sm text-muted">{{ p.ignored }} {{ p.ignored === 1 ? 'registro inválido será ignorado' : 'registros inválidos serão ignorados' }}.</p>
          }
          <fieldset class="mt-3 space-y-2">
            <legend class="mb-1 text-sm font-medium text-ink">Como restaurar</legend>
            <label class="flex cursor-pointer gap-2 text-sm text-ink">
              <input type="radio" name="restore-mode" class="mt-1 accent-brand" [checked]="mode() === 'merge'" (change)="mode.set('merge')" />
              <span><strong>Mesclar (recomendado)</strong>: acrescenta o que ainda não existe. Nada deste aparelho é apagado.</span>
            </label>
            <label class="flex cursor-pointer gap-2 text-sm text-ink">
              <input type="radio" name="restore-mode" class="mt-1 accent-brand" [checked]="mode() === 'replace'" (change)="mode.set('replace')" />
              <span><strong>Substituir tudo</strong>: apaga os dados pessoais deste aparelho e usa só os do backup (inclui as configurações).</span>
            </label>
          </fieldset>
          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="btn-primary" (click)="restore()" [disabled]="busy()" data-testid="backup-restore">Restaurar</button>
            <button type="button" class="btn-ghost" (click)="pending.set(null)">Cancelar</button>
          </div>
        </div>
      }

      <p class="min-h-5 text-sm text-muted" role="status" data-testid="backup-status">{{ status() }}</p>
    </section>
  `,
  host: { class: 'block' },
})
export class BackupSettings {
  private readonly backup = inject(BackupService);
  private readonly dialogs = inject(DialogsService);

  protected readonly busy = signal(false);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly mode = signal<RestoreMode>('merge');
  protected readonly pending = signal<{ backup: BackupFile; description: string; ignored: number; date: string } | null>(null);

  protected async export(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const { file, backup } = await this.backup.export();
      downloadFile(file, file.name);
      this.status.set(`Backup exportado: ${describe(this.backup.summary(backup))}.`);
    } catch {
      this.error.set('Não foi possível exportar o backup.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async choose(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.status.set('');
    this.error.set('');
    this.pending.set(null);
    if (!file) return;
    const result = await this.backup.read(file);
    if (!result.ok) {
      this.error.set(result.error);
      return;
    }
    const exported = Date.parse(result.backup.exportedAt);
    this.mode.set('merge');
    this.pending.set({
      backup: result.backup,
      description: describe(result.summary),
      ignored: result.ignored,
      date: Number.isFinite(exported)
        ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(exported))
        : '',
    });
  }

  protected async restore(): Promise<void> {
    const p = this.pending();
    if (!p) return;
    if (this.mode() === 'replace') {
      const ok = await this.dialogs.confirm({
        title: 'Substituir todos os dados?',
        message:
          'Os favoritos, anotações, histórico e configurações deste aparelho serão apagados e trocados pelos do backup. Esta ação não pode ser desfeita.',
        confirmLabel: 'Substituir',
        destructive: true,
      });
      if (!ok) return;
    }
    this.busy.set(true);
    try {
      const result = await this.backup.restore(p.backup, this.mode());
      this.pending.set(null);
      this.status.set(`Restauração concluída (${result.mode === 'merge' ? 'mesclada' : 'substituída'}): ${describe(result.written)}.`);
    } catch {
      this.error.set('Não foi possível restaurar o backup. Nenhum dado foi alterado.');
    } finally {
      this.busy.set(false);
    }
  }
}
