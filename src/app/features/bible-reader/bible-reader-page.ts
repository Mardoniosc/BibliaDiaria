import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-bible-reader-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Leitura" subtitle="Capítulo completo, versículo a versículo." />
    <app-gate-pending gate="G3" description="Leitura de capítulos com ajuste de fonte, temas, marcação e navegação entre capítulos." />
  `,
})
export class BibleReaderPage {}
