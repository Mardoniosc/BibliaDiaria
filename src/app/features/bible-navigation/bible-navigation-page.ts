import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-bible-navigation-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Bíblia" subtitle="Antigo e Novo Testamento." />
    <app-gate-pending gate="G3" description="Navegação por testamento, livro, capítulo e versículos, com busca rápida de livros." />
  `,
})
export class BibleNavigationPage {}
