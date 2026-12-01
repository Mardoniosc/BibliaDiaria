import { Service, signal } from '@angular/core';

export interface StorageEstimate {
  readonly usage: number;
  readonly quota: number;
}

/**
 * Informações e controle do armazenamento do navegador
 * (StorageManager: estimate/persist).
 */
@Service()
export class StorageService {
  private readonly persistedState = signal<boolean | null>(null);
  private readonly estimateState = signal<StorageEstimate | null>(null);

  /** null = desconhecido/não suportado. */
  readonly persisted = this.persistedState.asReadonly();
  readonly estimate = this.estimateState.asReadonly();

  get supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.storage;
  }

  async refresh(): Promise<void> {
    if (!this.supported) return;
    try {
      if (navigator.storage.persisted) {
        this.persistedState.set(await navigator.storage.persisted());
      }
      if (navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        this.estimateState.set({ usage: e.usage ?? 0, quota: e.quota ?? 0 });
      }
    } catch (error) {
      console.warn('[Storage] Não foi possível consultar o armazenamento.', error);
    }
  }

  /**
   * Solicita armazenamento persistente (reduz o risco de o navegador apagar a
   * Bíblia instalada quando o espaço estiver baixo). O navegador pode negar.
   */
  async requestPersistence(): Promise<boolean> {
    if (!this.supported || !navigator.storage.persist) return false;
    try {
      const granted = await navigator.storage.persist();
      this.persistedState.set(granted);
      return granted;
    } catch {
      return false;
    }
  }
}

/** Formata bytes em unidades legíveis (pt-BR). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  const digits = i === 0 || value >= 100 ? 0 : 1;
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: digits })} ${units[i]}`;
}
