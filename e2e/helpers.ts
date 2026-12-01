import { expect, type Page } from '@playwright/test';

/** Abre a tela de instalação e aguarda "Aplicativo pronto para uso offline!". */
export async function waitForBibleReady(page: Page): Promise<void> {
  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: 'Aplicativo pronto para uso offline!' })).toBeVisible({ timeout: 90_000 });
}

/*
 * Atenção: `page.waitForFunction` com função ASSÍNCRONA não espera o resultado
 * (a Promise retornada já conta como "verdadeira"). Por isso as esperas abaixo
 * usam `expect.poll` + `page.evaluate`, que aguarda o valor de fato.
 */

/** Aguarda o Service Worker ativo e controlando a página. */
export async function waitForServiceWorker(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const reg = await navigator.serviceWorker?.getRegistration();
          return !!reg?.active && !!navigator.serviceWorker.controller;
        }),
      { timeout: 30_000, intervals: [250, 500] },
    )
    .toBe(true);
}

/**
 * Aguarda o Service Worker controlar a página e TODOS os arquivos dos grupos
 * "prefetch" do ngsw.json estarem no Cache Storage. Retorna quantos são.
 */
export async function waitForAppShellCached(page: Page): Promise<number> {
  await waitForServiceWorker(page);
  let cached = 0;
  await expect
    .poll(
      async () => {
        cached = await page.evaluate(async () => {
          const manifest = await (await fetch('/ngsw.json?ngsw-cache-bust=' + Date.now())).json();
          const urls: string[] = manifest.assetGroups
            .filter((g: { installMode: string }) => g.installMode === 'prefetch')
            .flatMap((g: { urls: string[] }) => g.urls);
          for (const url of urls) {
            if (!(await caches.match(url))) return 0;
          }
          return urls.length;
        });
        return cached;
      },
      { timeout: 30_000, intervals: [250, 500] },
    )
    .toBeGreaterThan(0);
  return cached;
}
