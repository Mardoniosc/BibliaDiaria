import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-annotations-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Anotações" subtitle="Suas reflexões pessoais, guardadas só neste dispositivo." />
    <app-gate-pending gate="G6" description="Criar, editar e excluir anotações ligadas a passagens bíblicas." />
  `,
})
export class AnnotationsPage {}
