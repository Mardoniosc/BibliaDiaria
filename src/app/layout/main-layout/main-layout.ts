import { afterNextRender, Component, computed, ElementRef, inject, Injector, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { BibleInstallService } from '../../core/services/bible-install.service';
import { InstallProgress } from '../../shared/components/install-progress';
import { BottomNavigation } from '../bottom-navigation/bottom-navigation';
import { Header } from '../header/header';
import { SideNavigation } from '../side-navigation/side-navigation';

/** Estrutura principal: lateral (desktop), cabeçalho, conteúdo e navegação inferior (mobile). */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, SideNavigation, BottomNavigation, InstallProgress],
  template: `
    <button type="button" class="sr-only-focusable btn-primary fixed left-2 top-2 z-50" (click)="focusMain()">
      Pular para o conteúdo
    </button>
    <div class="flex min-h-dvh">
      <app-side-navigation class="hidden lg:block" />
      <div class="flex min-w-0 flex-1 flex-col">
        <app-header />
        @if (showInstallBanner()) {
          <app-install-progress [compact]="true" class="border-b border-line bg-surface" />
        }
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
  private readonly install = inject(BibleInstallService);
  private readonly url = toSignal(
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: '' },
  );

  /** Faixa de progresso em todas as telas, exceto na própria tela de instalação. */
  protected readonly showInstallBanner = computed(
    () =>
      (this.install.status() === 'installing' || this.install.status() === 'error') &&
      !this.url().startsWith('/offline'),
  );

  private readonly injector = inject(Injector);
  private lastPath: string | null = null;

  constructor() {
    // Acessibilidade em SPA: ao trocar de tela, o foco vai para o conteúdo
    // principal (leitores de tela anunciam a nova página). Mudanças só nos
    // parâmetros da URL (busca, sorteio) não movem o foco.
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        const path = e.urlAfterRedirects.split(/[?#]/)[0];
        const changed = this.lastPath !== null && path !== this.lastPath;
        this.lastPath = path;
        if (changed) {
          afterNextRender(() => this.main().nativeElement.focus({ preventScroll: true }), { injector: this.injector });
        }
      });
  }

  protected focusMain(): void {
    this.main().nativeElement.focus();
  }
}
