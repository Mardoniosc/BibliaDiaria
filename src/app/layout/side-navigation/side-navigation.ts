import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { AppLogo } from '../../shared/components/app-logo';
import { type NavItem, PRIMARY_NAV, SECONDARY_NAV } from '../navigation';

/** Link da navegação lateral. */
@Component({
  selector: 'app-side-nav-link',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon],
  template: `
    <a
      [routerLink]="item().path"
      routerLinkActive="is-active"
      [routerLinkActiveOptions]="{ exact: !!item().exact }"
      ariaCurrentWhenActive="page"
      class="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink [&.is-active]:bg-surface-2 [&.is-active]:text-ink"
    >
      <svg [lucideIcon]="item().icon" [size]="20"></svg>
      {{ item().label }}
    </a>
  `,
})
export class SideNavLink {
  readonly item = input.required<NavItem>();
}

/** Navegação lateral (notebooks e monitores). */
@Component({
  selector: 'app-side-navigation',
  imports: [RouterLink, SideNavLink, AppLogo],
  template: `
    <div class="sticky top-0 flex h-dvh w-64 flex-col border-r border-line bg-surface px-4 py-6">
      <a routerLink="/" class="mb-8 flex items-center gap-3 px-2" aria-label="Bíblia Diária — início">
        <app-logo [size]="40" />
        <span class="font-display text-2xl font-semibold text-ink">Bíblia Diária</span>
      </a>

      <nav aria-label="Navegação lateral" class="flex-1 overflow-y-auto">
        <ul class="space-y-1">
          @for (item of primary; track item.path) {
            <li><app-side-nav-link [item]="item" /></li>
          }
        </ul>
        <p class="mb-2 mt-6 px-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Mais</p>
        <ul class="space-y-1">
          @for (item of secondary; track item.path) {
            <li><app-side-nav-link [item]="item" /></li>
          }
        </ul>
      </nav>
    </div>
  `,
})
export class SideNavigation {
  protected readonly primary = PRIMARY_NAV;
  protected readonly secondary = SECONDARY_NAV;
}
