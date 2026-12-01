import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';

import type { AnnotationRecord } from '../../core/models/annotation.model';
import { ANNOTATION_MAX, AnnotationsService } from '../../core/services/annotations.service';
import type { VerseRange } from '../../core/services/favorites.service';
import { dateKeyToLongPtBr, localDateKey } from '../../core/utils/date-local';
import { formatRef } from '../../core/utils/passage-format';
import { DialogsService } from './dialogs.service';

export interface AnnotationDialogData {
  readonly range: VerseRange;
  readonly annotation?: AnnotationRecord;
}

export type AnnotationDialogResult = 'saved' | 'deleted' | undefined;

/** Criar, editar ou excluir uma anotação pessoal sobre uma passagem. */
@Component({
  selector: 'app-annotation-dialog',
  template: `
    <h2 id="annotation-title" class="font-display text-2xl font-semibold text-ink">
      {{ data.annotation ? 'Editar anotação' : 'Nova anotação' }}
    </h2>
    <p class="text-sm font-semibold text-accent-ink" data-testid="annotation-ref">{{ label }}</p>

    <label for="annotation-text" class="mt-4 block text-sm font-medium text-ink">Sua anotação</label>
    <textarea
      id="annotation-text"
      class="mt-1 block min-h-40 w-full resize-y rounded-xl border border-line bg-surface p-3 text-ink placeholder:text-muted"
      [maxLength]="max"
      [value]="text()"
      (input)="text.set($any($event.target).value)"
      placeholder="O que esta passagem diz para você?"
      aria-describedby="annotation-help"
      cdkFocusInitial
    ></textarea>
    <p id="annotation-help" class="mt-1 flex justify-between gap-2 text-xs text-muted">
      <span>Fica guardada só neste dispositivo.</span>
      <span>{{ text().length }}/{{ max }}</span>
    </p>
    @if (data.annotation) {
      <p class="mt-1 text-xs text-muted">Criada em {{ created }} · atualizada em {{ updated }}</p>
    }
    @if (error()) {
      <p class="mt-2 text-sm text-danger" role="alert">{{ error() }}</p>
    }

    <div class="mt-6 flex flex-wrap items-center gap-2">
      @if (data.annotation) {
        <button type="button" class="btn-ghost text-danger" (click)="remove()" [disabled]="busy()">Excluir</button>
      }
      <span class="flex-1"></span>
      <button type="button" class="btn-secondary" (click)="ref.close()">Cancelar</button>
      <button type="button" class="btn-primary" (click)="save()" [disabled]="busy() || !canSave()" data-testid="save-annotation">
        Salvar
      </button>
    </div>
  `,
  host: { class: 'card block w-[min(94vw,34rem)] p-6 shadow-xl' },
})
export class AnnotationDialog {
  protected readonly data = inject<AnnotationDialogData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<AnnotationDialogResult>>(DialogRef);
  private readonly annotations = inject(AnnotationsService);
  private readonly dialogs = inject(DialogsService);

  protected readonly max = ANNOTATION_MAX;
  protected readonly label = formatRef(this.data.range);
  protected readonly text = signal(this.data.annotation?.content ?? '');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly canSave = computed(() => this.text().trim().length > 0);
  protected readonly created = this.data.annotation ? dateKeyToLongPtBr(localDateKey(new Date(this.data.annotation.createdAt))) : '';
  protected readonly updated = this.data.annotation ? dateKeyToLongPtBr(localDateKey(new Date(this.data.annotation.updatedAt))) : '';

  protected async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.data.annotation) await this.annotations.update(this.data.annotation.id, this.text());
      else await this.annotations.create(this.data.range, this.text());
      this.ref.close('saved');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const annotation = this.data.annotation;
    if (!annotation) return;
    const confirmed = await this.dialogs.confirm({
      title: 'Excluir anotação?',
      message: `A anotação sobre ${this.label} será apagada deste dispositivo. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!confirmed) return;
    await this.annotations.remove(annotation.id);
    this.ref.close('deleted');
  }
}
