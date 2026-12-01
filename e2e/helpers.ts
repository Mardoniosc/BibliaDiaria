import { expect, type Page } from '@playwright/test';

/** Abre a tela de instalação e aguarda "Aplicativo pronto para uso offline!". */
export async function waitForBibleReady(page: Page): Promise<void> {
  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: 'Aplicativo pronto para uso offline!' })).toBeVisible({ timeout: 90_000 });
}

/** Aguarda o Service Worker controlar a página e todos os arquivos "prefetch" estarem no cache. */
export async function waitForAppShellCached(page: Page): Promise<number> {
  await page.waitForFunction(async () => !!navigator.serviceWorker?.controller, undefined, { timeout: 30_000 });
  const handle = await page.waitForFunction(
    async () => {
      const manifest = await (await fetch('/ngsw.json?ngsw-cache-bust=' + Date.now())).json();
      const urls: string[] = manifest.assetGroups
        .filter((g: { installMode: string }) => g.installMode === 'prefetch')
        .flatMap((g: { urls: string[] }) => g.urls);
      for (const url of urls) {
        if (!(await caches.match(url))) return false;
      }
      return urls.length;
    },
    undefined,
    { timeout: 30_000, polling: 500 },
  );
  return (await handle.jsonValue()) as number;
}
