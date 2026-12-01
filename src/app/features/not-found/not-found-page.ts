import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PageHeader } from '../../shared/components/page-header';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, PageHeader],
  template: `
    <app-page-header title="Página não encontrada" subtitle="O endereço acessado não existe neste aplicativo." />
    <a routerLink="/" class="btn-primary">Voltar ao início</a>
  `,
})
export class NotFoundPage {}
