import { InjectionToken } from '@angular/core';

/** Relógio do app (substituível nos testes): retorna o instante atual em ms. */
export const CLOCK = new InjectionToken<() => number>('CLOCK', {
  providedIn: 'root',
  factory: () => () => Date.now(),
});

/**
 * Fonte de aleatoriedade: número em [0, 1). Usa `crypto.getRandomValues`
 * (substituível nos testes por uma sequência determinística).
 */
export const RANDOM_SOURCE = new InjectionToken<() => number>('RANDOM_SOURCE', {
  providedIn: 'root',
  factory: () => () => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 2 ** 32;
  },
});
