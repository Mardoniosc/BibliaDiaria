import { Component, inject } from '@angular/core';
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
  }
}
