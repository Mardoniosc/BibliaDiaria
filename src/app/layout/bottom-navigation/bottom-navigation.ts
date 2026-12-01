import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { PRIMARY_NAV } from '../navigation';

/** Navegação inferior fixa (smartphones e tablets em retrato). */
@Component({
  selector: 'app-bottom-navigation',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon],
  template: `
    <nav
      aria-label="Navegação principal"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-surface/85"
    >
      <ul class="mx-auto grid max-w-xl grid-cols-5">
        @for (item of items; track item.path) {
          <li>
            <a
              [routerLink]="item.path"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{ exact: !!item.exact }"
              ariaCurrentWhenActive="page"
              class="group flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted transition-colors hover:text-ink [&.is-active]:text-brand"
            >
              <span
                class="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-[.is-active]:bg-accent/20"
              >
                <svg [lucideIcon]="item.icon" [size]="22" [strokeWidth]="1.9"></svg>
              </span>
              <span>{{ item.label }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class BottomNavigation {
  protected readonly items = PRIMARY_NAV;
}
