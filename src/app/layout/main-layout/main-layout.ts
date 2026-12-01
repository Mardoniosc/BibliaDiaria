import { Component, ElementRef, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { BottomNavigation } from '../bottom-navigation/bottom-navigation';
import { Header } from '../header/header';
import { SideNavigation } from '../side-navigation/side-navigation';

/** Estrutura principal: lateral (desktop), cabeçalho, conteúdo e navegação inferior (mobile). */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, SideNavigation, BottomNavigation],
  template: `
    <button type="button" class="sr-only-focusable btn-primary fixed left-2 top-2 z-50" (click)="focusMain()">
      Pular para o conteúdo
    </button>
    <div class="flex min-h-dvh">
      <app-side-navigation class="hidden lg:block" />
      <div class="flex min-w-0 flex-1 flex-col">
        <app-header />
        <main
          #main
          id="conteudo"
          tabindex="-1"
          class="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-5 outline-none lg:max-w-4xl lg:px-8 lg:pb-12"
        >
          <router-outlet />
        </main>
      </div>
    </div>
    <app-bottom-navigation class="lg:hidden" />
  `,
})
export class MainLayout {
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected focusMain(): void {
    this.main().nativeElement.focus();
  }
}
