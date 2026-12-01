import { InjectionToken } from '@angular/core';

import { AppDb } from './app-db';

/** Instância única do banco, injetável (substituível em testes). */
export const APP_DB = new InjectionToken<AppDb>('APP_DB', {
  providedIn: 'root',
  factory: () => new AppDb(),
});
