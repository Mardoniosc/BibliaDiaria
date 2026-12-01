import { Dialog } from '@angular/cdk/dialog';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import type { AnnotationDialogData, AnnotationDialogResult } from './annotation-dialog';
import type { ConfirmDialogData } from './confirm-dialog';

const COMMON = {
  backdropClass: ['bg-black/50', 'backdrop-blur-[2px]'],
  panelClass: ['app-dialog-panel'],
  restoreFocus: true,
  autoFocus: 'first-tabbable' as const,
};

/**
 * Abre diálogos acessíveis (Angular CDK): foco preso no diálogo, Esc fecha,
 * foco volta ao elemento de origem. Os componentes são carregados sob demanda.
 */
@Service()
export class DialogsService {
  private readonly dialog = inject(Dialog);

  async confirm(data: ConfirmDialogData): Promise<boolean> {
    const { ConfirmDialog } = await import('./confirm-dialog');
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialog, {
      ...COMMON,
      data,
      role: 'alertdialog',
      ariaLabelledBy: 'confirm-title',
      ariaDescribedBy: 'confirm-message',
    });
    return (await firstValueFrom(ref.closed)) === true;
  }

  async annotation(data: AnnotationDialogData): Promise<AnnotationDialogResult> {
    const { AnnotationDialog } = await import('./annotation-dialog');
    const ref = this.dialog.open<AnnotationDialogResult, AnnotationDialogData>(AnnotationDialog, {
      ...COMMON,
      data,
      ariaLabelledBy: 'annotation-title',
    });
    return firstValueFrom(ref.closed);
  }
}
