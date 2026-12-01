import { inject, Service, signal } from '@angular/core';

import { APP_DB } from '../db/app-db.token';
import type { AnnotationRecord } from '../models/annotation.model';
import { CLOCK } from '../utils/clock';
import { newId } from '../utils/id';
import { formatRef } from '../utils/passage-format';
import { matchesAll, type VerseRange } from './favorites.service';

/** Tamanho máximo de uma anotação. */
export const ANNOTATION_MAX = 5000;

export class AnnotationError extends Error {}

function cleanContent(content: string): string {
  const text = content.replace(/\r\n/g, '\n').trim();
  if (!text) throw new AnnotationError('Escreva alguma coisa antes de salvar.');
  if (text.length > ANNOTATION_MAX) throw new AnnotationError(`A anotação pode ter até ${ANNOTATION_MAX} caracteres.`);
  return text;
}

/** Anotações pessoais ligadas a passagens (tabela `annotations`), só no dispositivo. */
@Service()
export class AnnotationsService {
  private readonly db = inject(APP_DB);
  private readonly clock = inject(CLOCK);
  private readonly revision = signal(0);

  readonly changes = this.revision.asReadonly();

  /** Avisa as telas de que os dados mudaram por fora (ex.: restauração de backup). */
  notifyChanged(): void {
    this.revision.update((n) => n + 1);
  }

  private bump(): void {
    this.revision.update((n) => n + 1);
  }

  async create(range: VerseRange, content: string): Promise<AnnotationRecord> {
    const now = this.clock();
    const record: AnnotationRecord = { id: newId(), ...range, content: cleanContent(content), createdAt: now, updatedAt: now };
    await this.db.annotations.add(record);
    this.bump();
    return record;
  }

  async update(id: string, content: string): Promise<AnnotationRecord> {
    const existing = await this.db.annotations.get(id);
    if (!existing) throw new AnnotationError('Anotação não encontrada.');
    const record: AnnotationRecord = { ...existing, content: cleanContent(content), updatedAt: this.clock() };
    await this.db.annotations.put(record);
    this.bump();
    return record;
  }

  async remove(id: string): Promise<void> {
    await this.db.annotations.delete(id);
    this.bump();
  }

  async get(id: string): Promise<AnnotationRecord | undefined> {
    return this.db.annotations.get(id);
  }

  /** Atualizadas mais recentemente primeiro. */
  async list(): Promise<AnnotationRecord[]> {
    return this.db.annotations.orderBy('updatedAt').reverse().toArray();
  }

  async forChapter(bookId: string, chapter: number): Promise<AnnotationRecord[]> {
    const list = await this.db.annotations.where('bookId').equals(bookId).filter((a) => a.chapter === chapter).toArray();
    return list.sort((a, b) => a.verseStart - b.verseStart || a.createdAt - b.createdAt);
  }

  async search(query: string): Promise<AnnotationRecord[]> {
    return (await this.list()).filter((a) => matchesAll(`${formatRef(a)} ${a.content}`, query));
  }
}
