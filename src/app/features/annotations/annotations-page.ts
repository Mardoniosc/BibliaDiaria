import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import type { AnnotationRecord } from '../../core/models/annotation.model';
import { AnnotationsService } from '../../core/services/annotations.service';
import { dateKeyToLongPtBr, localDateKey } from '../../core/utils/date-local';
import { formatRef, formatVerseRange } from '../../core/utils/passage-format';
import { AppIcon } from '../../shared/components/icon';
import { PageHeader } from '../../shared/components/page-header';
import { DialogsService } from '../../shared/dialogs/dialogs.service';

@Component({
  selector: 'app-annotations-page',
  imports: [PageHeader, RouterLink, AppIcon],
  template: `
    <app-page-header title="Anotações" subtitle="Suas reflexões, guardadas só neste dispositivo." />

    @if (total() > 0 || query()) {
      <div class="mb-4">
        <label for="note-search" class="mb-1 block text-sm font-medium text-ink">Pesquisar nas anotações</label>
        <input
          id="note-search"
          type="search"
          class="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-ink placeholder:text-muted"
          placeholder="Palavra ou referência"
          [value]="query()"
          (input)="setQuery($any($event.target).value)"
          autocomplete="off"
        />
      </div>
    }

    @if (list.value(); as items) {
      @if (items.length === 0) {
        @if (query()) {
          <p class="card p-5 text-center text-muted" role="status">Nenhuma anotação encontrada para “{{ query() }}”.</p>
        } @else {
          <div class="card p-6 text-center">
            <p class="font-semibold text-ink">Nenhuma anotação ainda.</p>
            <p class="mt-1 text-sm text-muted">
              No leitor, toque nos versículos e escolha “Adicionar anotação” para registrar o que a passagem diz para você.
            </p>
            <a routerLink="/biblia" class="btn-primary mt-4"><app-icon name="book-open" [size]="18" /> Abrir a Bíblia</a>
          </div>
        }
      } @else {
        <p class="mb-2 text-sm text-muted" role="status" data-testid="annotations-count">
          {{ items.length }} {{ items.length === 1 ? 'anotação' : 'anotações' }}
        </p>
        <ul class="space-y-3">
          @for (a of items; track a.id) {
            <li class="card p-4" data-testid="annotation-item">
              <div class="flex flex-wrap items-baseline justify-between gap-x-3">
                <a
                  [routerLink]="['/biblia', a.bookId, a.chapter]"
                  [queryParams]="{ v: range(a) }"
                  class="font-display text-xl font-semibold text-ink underline-offset-4 hover:underline"
                  >{{ label(a) }}</a
                >
                <span class="text-xs text-muted">
                  {{ a.updatedAt > a.createdAt ? 'Atualizada em ' + date(a.updatedAt) : 'Criada em ' + date(a.createdAt) }}
                </span>
              </div>
              <p class="mt-2 whitespace-pre-line text-ink" data-testid="annotation-content">{{ a.content }}</p>
              <div class="mt-3 flex flex-wrap gap-1">
                <button type="button" class="btn-ghost min-h-9 px-3 text-sm" (click)="edit(a)" [attr.aria-label]="'Editar anotação sobre ' + label(a)">
                  <app-icon name="notebook-pen" [size]="16" /> Editar
                </button>
                <button
                  type="button"
                  class="btn-ghost min-h-9 px-3 text-sm text-danger"
                  (click)="remove(a)"
                  [attr.aria-label]="'Excluir anotação sobre ' + label(a)"
                >
                  <app-icon name="x" [size]="16" /> Excluir
                </button>
              </div>
            </li>
          }
        </ul>
      }
    }
    <p class="mt-3 min-h-5 text-sm text-muted" aria-live="polite">{{ feedback() }}</p>
  `,
})
export class AnnotationsPage {
  private readonly annotations = inject(AnnotationsService);
  private readonly dialogs = inject(DialogsService);
  private readonly router = inject(Router);

  readonly q = input<string>();
  private readonly typed = signal<string | null>(null);
  protected readonly query = computed(() => this.typed() ?? this.q() ?? '');
  protected readonly feedback = signal('');

  protected readonly list = resource({
    params: () => ({ q: this.query(), v: this.annotations.changes() }),
    loader: ({ params }) => (params.q.trim() ? this.annotations.search(params.q) : this.annotations.list()),
  });
  private readonly all = resource({
    params: () => ({ v: this.annotations.changes() }),
    loader: () => this.annotations.list(),
  });
  protected readonly total = computed(() => this.all.value()?.length ?? 0);

  protected setQuery(value: string): void {
    this.typed.set(value);
    void this.router.navigate([], { queryParams: { q: value || null }, replaceUrl: true });
  }

  protected label(a: AnnotationRecord): string {
    return formatRef(a);
  }

  protected range(a: AnnotationRecord): string {
    return formatVerseRange(a.verseStart, a.verseEnd);
  }

  protected date(ts: number): string {
    return dateKeyToLongPtBr(localDateKey(new Date(ts)));
  }

  protected async edit(a: AnnotationRecord): Promise<void> {
    const result = await this.dialogs.annotation({ range: a, annotation: a });
    if (result === 'saved') this.feedback.set('Anotação atualizada.');
    if (result === 'deleted') this.feedback.set('Anotação excluída.');
  }

  protected async remove(a: AnnotationRecord): Promise<void> {
    const confirmed = await this.dialogs.confirm({
      title: 'Excluir anotação?',
      message: `A anotação sobre ${this.label(a)} será apagada deste dispositivo. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!confirmed) return;
    await this.annotations.remove(a.id);
    this.feedback.set('Anotação excluída.');
  }
}
