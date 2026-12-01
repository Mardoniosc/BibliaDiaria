import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-offline-setup-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Uso offline" subtitle="Instalação dos dados bíblicos no dispositivo." />
    <app-gate-pending gate="G3" description="Download, validação e instalação da Bíblia no IndexedDB, com progresso e verificação de integridade." />
  `,
})
export class OfflineSetupPage {}
