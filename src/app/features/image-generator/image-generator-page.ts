import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-image-generator-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Criar imagem" subtitle="Transforme um versículo em uma imagem para compartilhar." />
    <app-gate-pending gate="G5" description="Editor com prévia em tempo real, fundos, fontes, formatos de redes sociais e exportação PNG." />
  `,
})
export class ImageGeneratorPage {}
