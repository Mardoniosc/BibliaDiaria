import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject } from '@angular/core';

export interface ConfirmDialogData {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  /** Ação destrutiva (botão vermelho). */
  readonly destructive?: boolean;
}

/** Confirmação simples (ex.: excluir anotação). O foco inicial fica em "Cancelar". */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <h2 id="confirm-title" class="font-display text-2xl font-semibold text-ink">{{ data.title }}</h2>
    <p id="confirm-message" class="mt-2 text-muted">{{ data.message }}</p>
    <div class="mt-6 flex flex-wrap justify-end gap-2">
      <button type="button" class="btn-secondary" (click)="close(false)" cdkFocusInitial>Cancelar</button>
      <button
        type="button"
        class="btn"
        [class]="data.destructive ? 'bg-danger text-white hover:opacity-90' : 'bg-brand text-brand-ink hover:opacity-90'"
        (click)="close(true)"
        data-testid="confirm"
      >
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
  host: { class: 'card block w-[min(92vw,28rem)] p-6 shadow-xl' },
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);

  protected close(result: boolean): void {
    this.ref.close(result);
  }
}
