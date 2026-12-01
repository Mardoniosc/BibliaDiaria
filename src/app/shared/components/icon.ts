import { Component, computed, input } from '@angular/core';

import { type IconName, ICONS } from '../icons';

type Attrs = Record<string, string | number | undefined>;

/**
 * Ícone Lucide renderizado como SVG inline.
 * Decorativo por padrão (aria-hidden); informe `label` quando o ícone
 * transmitir informação sozinho.
 */
@Component({
  selector: 'app-icon',
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
      [attr.width]="size()"
      [attr.height]="size()"
      [attr.stroke-width]="strokeWidth()"
      [attr.aria-hidden]="label() ? null : 'true'"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
    >
      @for (node of nodes(); track $index) {
        @switch (node.tag) {
          @case ('path') {
            <svg:path [attr.d]="node.a['d']" />
          }
          @case ('circle') {
            <svg:circle [attr.cx]="node.a['cx']" [attr.cy]="node.a['cy']" [attr.r]="node.a['r']" />
          }
          @case ('rect') {
            <svg:rect
              [attr.x]="node.a['x']"
              [attr.y]="node.a['y']"
              [attr.width]="node.a['width']"
              [attr.height]="node.a['height']"
              [attr.rx]="node.a['rx']"
              [attr.ry]="node.a['ry']"
            />
          }
          @case ('line') {
            <svg:line [attr.x1]="node.a['x1']" [attr.y1]="node.a['y1']" [attr.x2]="node.a['x2']" [attr.y2]="node.a['y2']" />
          }
          @case ('polyline') {
            <svg:polyline [attr.points]="node.a['points']" />
          }
          @case ('polygon') {
            <svg:polygon [attr.points]="node.a['points']" />
          }
          @case ('ellipse') {
            <svg:ellipse [attr.cx]="node.a['cx']" [attr.cy]="node.a['cy']" [attr.rx]="node.a['rx']" [attr.ry]="node.a['ry']" />
          }
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class AppIcon {
  readonly name = input.required<IconName>();
  readonly size = input<number>(24);
  readonly strokeWidth = input<number>(2);
  readonly label = input<string>();

  protected readonly nodes = computed(() =>
    (ICONS[this.name()] ?? []).map(([tag, a]) => ({ tag, a: a as Attrs })),
  );
}
