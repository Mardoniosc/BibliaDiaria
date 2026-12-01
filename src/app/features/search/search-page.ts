import { Component } from '@angular/core';

import { GatePending } from '../../shared/components/gate-pending';
import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-search-page',
  imports: [PageHeader, GatePending],
  template: `
    <app-page-header title="Buscar" subtitle="Palavras, expressões ou referências (ex.: João 3:16)." />
    <app-gate-pending gate="G6" description="Busca textual offline com índice local e destaque dos termos." />
  `,
})
export class SearchPage {}
