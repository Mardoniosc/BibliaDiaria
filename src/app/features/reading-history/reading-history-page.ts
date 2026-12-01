import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-reading-history-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Histórico" subtitle="Suas leituras e sua constância." />
    <app-gate-pending gate="G4" description="Histórico cronológico, dias consecutivos, total de dias e passagens lidas." />
  `,
})
export class ReadingHistoryPage {}
