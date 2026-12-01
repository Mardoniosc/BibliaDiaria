import { Component, input } from '@angular/core';

/** Marca do aplicativo: Bíblia aberta com cruz e luz (mesmo desenho dos ícones da PWA). */
@Component({
  selector: 'app-logo',
  template: `
    <svg
      viewBox="0 0 512 512"
      [attr.width]="size()"
      [attr.height]="size()"
      aria-hidden="true"
      focusable="false"
      class="shrink-0 rounded-[22%]"
    >
      <defs>
        <linearGradient [attr.id]="bgId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#22355c" />
          <stop offset="1" stop-color="#101a2e" />
        </linearGradient>
        <radialGradient [attr.id]="glowId" cx="50%" cy="38%" r="48%">
          <stop offset="0" stop-color="#e9d49b" stop-opacity=".55" />
          <stop offset="1" stop-color="#e9d49b" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" [attr.fill]="'url(#' + bgId + ')'" />
      <circle cx="256" cy="200" r="210" [attr.fill]="'url(#' + glowId + ')'" />
      <rect x="243" y="92" width="26" height="128" rx="7" fill="#d9b45a" />
      <rect x="206" y="124" width="100" height="24" rx="7" fill="#d9b45a" />
      <path d="M256 268c-42-28-96-36-152-30v154c56-6 110 2 152 28z" fill="#faf7f0" />
      <path d="M256 268c42-28 96-36 152-30v154c-56-6-110 2-152 28z" fill="#efe5cf" />
      <path d="M256 268v152" stroke="#c9a24b" stroke-width="6" />
    </svg>
  `,
  host: { class: 'inline-flex' },
})
export class AppLogo {
  readonly size = input(32);
  // IDs únicos por instância: se dois logos compartilham o mesmo id e o
  // primeiro está oculto (display:none), o gradiente deixa de ser pintado.
  private readonly uid = ++logoCounter;
  protected readonly bgId = `bd-logo-bg-${this.uid}`;
  protected readonly glowId = `bd-logo-glow-${this.uid}`;
}

let logoCounter = 0;
