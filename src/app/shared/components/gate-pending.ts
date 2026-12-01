import { Component, input } from '@angular/core';
import { AppIcon } from './icon';

/**
 * Aviso explícito de funcionalidade ainda não entregue.
 * Usado apenas durante o desenvolvimento por gates; nenhuma tela deve
 * simular dados ou comportamento que ainda não existe.
 */
@Component({
  selector: 'app-gate-pending',
  imports: [AppIcon],
  template: `
    <div class="card flex items-start gap-3 p-4" role="status">
      <app-icon name="hammer" [size]="20" class="mt-0.5 text-accent-ink" />
      <div>
        <p class="font-semibold text-ink">Em desenvolvimento — etapa {{ gate() }}</p>
        <p class="text-sm text-muted">{{ description() }}</p>
      </div>
    </div>
  `,
  host: { class: 'block' },
})
export class GatePending {
  readonly gate = input.required<string>();
  readonly description = input.required<string>();
}
