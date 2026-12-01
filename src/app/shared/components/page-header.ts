import { Component, input } from '@angular/core';

/** Cabeçalho padrão das páginas (título h1 + subtítulo opcional). */
@Component({
  selector: 'app-page-header',
  template: `
    @if (eyebrow()) {
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-accent-ink">{{ eyebrow() }}</p>
    }
    <h1 class="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">{{ title() }}</h1>
    @if (subtitle()) {
      <p class="mt-1 text-muted">{{ subtitle() }}</p>
    }
    <ng-content />
  `,
  host: { class: 'mb-6 block' },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly eyebrow = input<string>();
}
