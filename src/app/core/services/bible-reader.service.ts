import { inject, Service, signal } from '@angular/core';

import { getCatalogBook } from '../data/book-catalog';
import { APP_DB } from '../db/app-db.token';
import { META_KEYS, type ReadingPosition } from '../models/meta.model';

/** Guarda e recupera a posição de leitura (para "Continuar leitura"). */
@Service()
export class BibleReaderService {
  private readonly db = inject(APP_DB);
  private readonly positionState = signal<ReadingPosition | null>(null);
  private pending: ReturnType<typeof setTimeout> | null = null;
  private queued: ReadingPosition | null = null;

  readonly lastPosition = this.positionState.asReadonly();
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.db.meta
      .get(META_KEYS.lastPosition)
      .then((rec) => {
        const pos = rec?.value as ReadingPosition | undefined;
        if (pos && getCatalogBook(pos.bookId)) this.positionState.set(pos);
      })
      .catch(() => undefined);
  }

  /** Relê a posição gravada (ex.: após restaurar um backup). */
  async reload(): Promise<void> {
    const rec = await this.db.meta.get(META_KEYS.lastPosition);
    const pos = rec?.value as ReadingPosition | undefined;
    this.positionState.set(pos && getCatalogBook(pos.bookId) ? pos : null);
  }

  /** Registra a posição (gravação agrupada para não escrever a cada rolagem). */
  savePosition(bookId: string, chapter: number, verse: number, delayMs = 400): void {
    const pos: ReadingPosition = { bookId, chapter, verse, updatedAt: Date.now() };
    this.positionState.set(pos);
    this.queued = pos;
    if (this.pending) clearTimeout(this.pending);
    this.pending = setTimeout(() => void this.flush(), delayMs);
  }

  /** Grava imediatamente a posição pendente. */
  async flush(): Promise<void> {
    if (this.pending) clearTimeout(this.pending);
    this.pending = null;
    const pos = this.queued;
    this.queued = null;
    if (pos) await this.db.meta.put({ key: META_KEYS.lastPosition, value: pos });
  }
}
