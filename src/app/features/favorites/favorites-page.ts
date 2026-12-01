import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-favorites-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Favoritos" subtitle="Suas passagens guardadas." />
    <app-gate-pending gate="G6" description="Favoritar versículos e intervalos, pesquisar, criar imagens e compartilhar." />
  `,
})
export class FavoritesPage {}
