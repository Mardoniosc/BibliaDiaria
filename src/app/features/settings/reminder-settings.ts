import { Component, computed, inject, signal } from '@angular/core';

import { InstallService } from '../../core/services/install.service';
import { ReminderService } from '../../core/services/reminder.service';
import { SettingsService } from '../../core/services/settings.service';
import { downloadFile } from '../../core/utils/download';
import { AppIcon } from '../../shared/components/icon';

/** Ajustes do lembrete diário, com explicação honesta das limitações de cada aparelho. */
@Component({
  selector: 'app-reminder-settings',
  imports: [AppIcon],
  template: `
    <section class="card space-y-4 p-5" aria-labelledby="lembrete-titulo">
      <h2 id="lembrete-titulo" class="font-semibold text-ink">Lembrete diário</h2>

      <label class="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span class="text-ink">Lembrar-me de ler todos os dias</span>
        <input
          type="checkbox"
          role="switch"
          class="size-6 accent-brand"
          [checked]="enabled()"
          (change)="toggle($any($event.target).checked)"
          data-testid="reminder-toggle"
        />
      </label>

      <div class="flex flex-wrap items-center gap-3">
        <label for="reminder-time" class="text-sm font-medium text-ink">Horário</label>
        <input
          id="reminder-time"
          type="time"
          class="min-h-11 rounded-xl border border-line bg-surface px-3 text-ink disabled:opacity-60"
          [value]="time()"
          [disabled]="!enabled()"
          (change)="setTime($any($event.target).value)"
          data-testid="reminder-time"
        />
      </div>

      @if (enabled()) {
        <ul class="space-y-2 text-sm" data-testid="reminder-status">
          <li class="flex gap-2">
            <app-icon name="circle-check" [size]="18" class="mt-0.5 shrink-0 text-success" />
            <span class="text-ink">Com o app aberto: aviso na tela inicial a partir das {{ time() }}.</span>
          </li>
          <li class="flex gap-2">
            <app-icon [name]="permissionIcon()" [size]="18" class="mt-0.5 shrink-0" [class]="permission() === 'granted' ? 'text-success' : 'text-muted'" />
            <span class="text-ink" data-testid="reminder-permission">{{ permissionLabel() }}</span>
          </li>
          <li class="flex gap-2">
            <app-icon [name]="reminder.background() === 'registered' ? 'circle-check' : 'info'" [size]="18" class="mt-0.5 shrink-0" [class]="reminder.background() === 'registered' ? 'text-success' : 'text-muted'" />
            <span class="text-ink">{{ backgroundLabel() }}</span>
          </li>
        </ul>

        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-secondary" (click)="addToCalendar()" data-testid="reminder-ics">
            <app-icon name="calendar-check" [size]="18" /> Adicionar ao calendário
          </button>
          <button type="button" class="btn-ghost" (click)="test()" [disabled]="permission() !== 'granted'">Testar notificação</button>
        </div>
        <p class="min-h-5 text-sm text-muted" aria-live="polite">{{ feedback() }}</p>
      }

      <details class="rounded-xl bg-surface-2 p-3 text-sm text-ink">
        <summary class="cursor-pointer font-medium">Como funcionam os lembretes</summary>
        <div class="mt-2 space-y-2 text-muted">
          <p>Este aplicativo não tem servidor, então não há como enviar notificações “de fora” no horário exato. Por isso, ele combina três formas:</p>
          <p><strong class="text-ink">Com o app aberto</strong>, o lembrete aparece no horário escolhido.</p>
          <p>
            <strong class="text-ink">Em segundo plano</strong> (Chrome e Edge, com o app instalado), o navegador acorda o app algumas vezes por dia
            e mostra a notificação se você ainda não leu. O momento exato é decidido pelo navegador e pode atrasar.
          </p>
          <p>
            <strong class="text-ink">Pelo calendário</strong>: “Adicionar ao calendário” cria um evento diário com alarme no seu app de calendário.
            É a forma mais confiável no iPhone e no iPad, onde aplicativos web não agendam notificações.
          </p>
          @if (install.platform === 'ios') {
            <p>No iPhone/iPad, as notificações só funcionam com o app adicionado à Tela de Início (iOS 16.4 ou mais novo).</p>
          }
        </div>
      </details>
    </section>
  `,
  host: { class: 'block' },
})
export class ReminderSettings {
  protected readonly reminder = inject(ReminderService);
  protected readonly install = inject(InstallService);
  private readonly settings = inject(SettingsService);

  protected readonly enabled = computed(() => this.settings.settings().notificationEnabled);
  protected readonly time = computed(() => this.settings.settings().notificationTime);
  protected readonly permission = this.reminder.permission;
  protected readonly feedback = signal('');

  protected readonly permissionLabel = computed(() => {
    switch (this.permission()) {
      case 'granted':
        return 'Notificações permitidas: com o app em segundo plano, o lembrete aparece como notificação.';
      case 'denied':
        return 'Notificações bloqueadas. Para receber notificações, permita-as nas configurações do navegador para este site.';
      case 'default':
        return 'Notificações ainda não permitidas. Desative e ative o lembrete para o navegador perguntar.';
      default:
        return 'Este navegador não oferece notificações. Use o aviso na tela inicial ou o calendário.';
    }
  });

  protected readonly permissionIcon = computed(() => (this.permission() === 'granted' ? 'circle-check' : 'info'));

  protected readonly backgroundLabel = computed(() => {
    switch (this.reminder.background()) {
      case 'registered':
        return 'Lembrete em segundo plano ativo (o navegador decide o momento exato).';
      case 'unavailable':
        return 'Lembrete em segundo plano: disponível no Chrome e no Edge com o app instalado.';
      default:
        return 'Lembrete em segundo plano não é suportado neste navegador.';
    }
  });

  protected async toggle(on: boolean): Promise<void> {
    if (on) await this.reminder.enable();
    else await this.reminder.disable();
  }

  protected async setTime(value: string): Promise<void> {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) await this.reminder.setTime(value);
  }

  protected addToCalendar(): void {
    const file = this.reminder.calendarFile();
    downloadFile(file, file.name);
    this.feedback.set('Arquivo do calendário baixado. Abra-o para adicionar o lembrete diário.');
  }

  protected async test(): Promise<void> {
    const ok = await this.reminder.test();
    this.feedback.set(ok ? 'Notificação de teste enviada.' : 'Não foi possível mostrar a notificação.');
  }
}
