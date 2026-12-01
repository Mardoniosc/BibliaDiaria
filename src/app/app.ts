import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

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
  }
}
