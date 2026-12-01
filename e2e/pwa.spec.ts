import { expect, test } from '@playwright/test';

/** Aguarda o Service Worker ativo e controlando a página. */
async function waitForServiceWorker(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!reg?.active && !!navigator.serviceWorker.controller;
  }, undefined, { timeout: 30_000 });
}

/**
 * Aguarda até que TODOS os arquivos dos grupos "prefetch" do ngsw.json
 * estejam no Cache Storage (só então o app shell está garantido offline).
 */
async function waitForPrefetchComplete(page: import('@playwright/test').Page): Promise<number> {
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

test.describe('PWA', () => {
  test('manifest válido com ícones acessíveis', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('manifest.webmanifest');
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest.name).toBe('Bíblia Diária');
    expect(manifest.lang).toBe('pt-BR');
    expect(manifest.display).toBe('standalone');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const r = await request.get(`/${icon.src}`);
      expect(r.ok(), icon.src).toBe(true);
    }
  });

  test('Service Worker registra, controla a página e aparece nos Ajustes', async ({ page }) => {
    await page.goto('/');
    await waitForServiceWorker(page);
    const scriptUrl = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL ?? navigator.serviceWorker.controller?.scriptURL);
    expect(scriptUrl).toMatch(/\/sw\.js$/);
    await page.goto('/ajustes');
    await expect(page.getByTestId('sw-status')).toHaveText('Ativo');
  });

  test('app shell abre sem internet após a primeira visita', async ({ page, context }) => {
    await page.goto('/');
    await waitForServiceWorker(page);
    // Garante que o ngsw terminou de baixar os grupos "prefetch".
    const cached = await waitForPrefetchComplete(page);
    expect(cached).toBeGreaterThan(20);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
    await expect(page.locator('app-header').getByRole('status')).toHaveText('Offline');

    // Rota lazy ainda não visitada também precisa abrir offline.
    await page.goto('/historico');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Histórico');
    await page.goto('/ajustes');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes');
    await context.setOffline(false);
  });
});
