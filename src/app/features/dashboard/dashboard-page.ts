import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { greetingFor, longDatePtBr } from '../../core/utils/date-local';
import { ContinueReading } from '../../shared/components/continue-reading';
import { GatePending } from '../../shared/components/gate-pending';
import { InstallProgress } from '../../shared/components/install-progress';
import { AppIcon } from '../../shared/components/icon';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, GatePending, InstallProgress, ContinueReading, AppIcon],
  template: `
    <section aria-labelledby="saudacao" class="mb-6">
      <p class="text-sm text-muted first-letter:uppercase">{{ today }}</p>
      <h1 id="saudacao" class="font-display text-4xl font-semibold leading-tight text-ink">{{ greeting }}!</h1>
      <p class="mt-1 text-lg text-muted">Alimente sua fé diariamente.</p>
    </section>

    <section
      aria-labelledby="leitura-do-dia"
      class="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 p-6 text-white shadow-lg sm:p-8"
    >
      <div
        class="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-gold-300/20 blur-3xl"
        aria-hidden="true"
      ></div>
      <p class="text-xs font-semibold uppercase tracking-[0.2em] text-gold-200">Leitura do dia</p>
      <h2 id="leitura-do-dia" class="mt-2 font-display text-2xl font-semibold">A Palavra para hoje</h2>
      <p class="mt-3 max-w-prose text-white/85">
        A passagem do dia aparecerá aqui assim que os dados bíblicos estiverem instalados no dispositivo.
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <a routerLink="/diaria" class="btn bg-gold-400 text-navy-950 hover:bg-gold-300">
          <app-icon name="book-open" [size]="18" />
          Começar leitura
        </a>
      </div>
    </section>

    <app-install-progress class="mb-4" />
    <app-continue-reading class="mb-4" />

    <section aria-label="Atalhos" class="mb-8 grid gap-3 sm:grid-cols-2">
      <a routerLink="/aleatorio" class="card flex items-center gap-4 p-4 transition-colors hover:bg-surface-2">
        <span class="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
          <app-icon name="shuffle" [size]="22" />
        </span>
        <span>
          <span class="block font-semibold text-ink">Passagem aleatória</span>
          <span class="block text-sm text-muted">Surpreenda-me com a Palavra</span>
        </span>
      </a>
      <a routerLink="/biblia" class="card flex items-center gap-4 p-4 transition-colors hover:bg-surface-2">
        <span class="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-ink">
          <app-icon name="compass" [size]="22" />
        </span>
        <span>
          <span class="block font-semibold text-ink">Escolher passagem</span>
          <span class="block text-sm text-muted">Livro, capítulo e versículos</span>
        </span>
      </a>
    </section>

    <app-gate-pending
      gate="G4"
      description="Leitura do dia, sequência de dias, últimas leituras e favoritos no painel serão ligados aos dados reais nas etapas G3–G6."
    />
  `,
})
export class DashboardPage {
  private readonly now = new Date();
  protected readonly greeting = greetingFor(this.now);
  protected readonly today = longDatePtBr(this.now);
}
