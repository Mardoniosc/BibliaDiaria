import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-random-reading-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Surpreenda-me com a Palavra" subtitle="Uma passagem bíblica aleatória, sempre completa." />
    <app-gate-pending gate="G4" description="Sorteio de um versículo, pequeno trecho, passagem maior ou capítulo completo — totalmente offline." />
  `,
})
export class RandomReadingPage {}
