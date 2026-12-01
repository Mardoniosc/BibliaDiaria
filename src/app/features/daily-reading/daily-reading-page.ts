import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-daily-reading-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Leitura do dia" subtitle="Uma passagem escolhida para hoje." />
    <app-gate-pending gate="G4" description="A leitura do dia usa uma programação local e determinística: a mesma passagem durante todo o dia." />
  `,
})
export class DailyReadingPage {}
