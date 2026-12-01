import { Component, inject, Injector } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { BibleInstallService } from './core/services/bible-install.service';
import { InstallService } from './core/services/install.service';
import { SettingsService } from './core/services/settings.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {
  constructor() {
    // Instancia cedo para aplicar tema e preferências de leitura.
    inject(SettingsService);
    // Captura o convite de instalação da PWA (o evento chega logo no início).
    inject(InstallService);
    // Verifica/instala a Bíblia para uso offline (em Web Worker, sem travar a interface).
    void inject(BibleInstallService).init();
    // Índice de busca e lembrete diário: carregados sob demanda para não pesar no pacote inicial.
    const injector = inject(Injector);
    void import('./core/services/search.service').then((m) => injector.get(m.SearchService));
    void import('./core/services/reminder.service').then((m) => injector.get(m.ReminderService));
  }
}
