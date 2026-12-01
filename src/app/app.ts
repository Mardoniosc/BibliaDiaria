import { Component, inject, Injector } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { BibleInstallService } from './core/services/bible-install.service';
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
    // Verifica/instala a Bíblia para uso offline (em Web Worker, sem travar a interface).
    void inject(BibleInstallService).init();
    // Índice de busca: construído após a instalação. Carregado sob demanda para
    // não pesar no pacote inicial.
    const injector = inject(Injector);
    void import('./core/services/search.service').then((m) => injector.get(m.SearchService));
  }
}
