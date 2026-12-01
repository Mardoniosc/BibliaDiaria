import { type EnvironmentProviders, type Provider } from '@angular/core';
import { provideRouter, type Routes } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { APP_DB, AppDb } from '../app/core/db/app-db';
import { newId } from '../app/core/utils/id';

/** Cria um banco isolado (nome único) para cada teste. */
export function createTestDb(): AppDb {
  return new AppDb(`test-${newId()}`);
}

/** Providers comuns para testes de componentes/serviços. */
export function testProviders(db: AppDb, routes: Routes = []): (Provider | EnvironmentProviders)[] {
  return [
    { provide: APP_DB, useValue: db },
    provideRouter(routes),
    provideServiceWorker('sw.js', { enabled: false }),
  ];
}

/** Remove o banco de teste. */
export async function disposeTestDb(db: AppDb): Promise<void> {
  db.close();
  await db.delete();
}
