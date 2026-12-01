import { Component, input } from '@angular/core';
import { LucideHammer } from '@lucide/angular';

/**
 * Aviso explícito de funcionalidade ainda não entregue.
 * Usado apenas durante o desenvolvimento por gates; nenhuma tela deve
 * simular dados ou comportamento que ainda não existe.
 */
@Component({
  selector: 'app-gate-pending',
  imports: [LucideHammer],
  template: `
    <div class="card flex items-start gap-3 p-4" role="status">
      <svg lucideHammer [size]="20" class="mt-0.5 text-accent-ink"></svg>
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
