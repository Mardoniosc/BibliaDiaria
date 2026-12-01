import { expect, type Page, test } from '@playwright/test';

/**
 * Auditoria de desempenho no build de produção.
 * No projeto "mobile", a CPU é desacelerada 4× (aproxima um Android intermediário).
 * As medidas são anexadas ao relatório do Playwright e impressas no console.
 */

async function throttle(page: Page, isMobile: boolean): Promise<void> {
  if (!isMobile) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

/** Coleta tarefas longas (> 50 ms) da thread principal. */
async function watchLongTasks(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __longTasks: number[] };
    w.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__longTasks.push(Math.round(e.duration));
    }).observe({ type: 'longtask', buffered: true });
  });
}

const longTasks = (page: Page) => page.evaluate(() => (window as unknown as { __longTasks: number[] }).__longTasks.splice(0));

test('desempenho: carregamento, instalação, busca e leitura @perf', async ({ page, isMobile }, testInfo) => {
  test.setTimeout(240_000);
  await watchLongTasks(page);
  await throttle(page, isMobile);

  // 1. Primeiro acesso (sem cache).
  await page.goto('/');
  await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
  const load = await page.evaluate(
    () =>
      new Promise<{ fcp: number; lcp: number; js: number; css: number }>((resolve) => {
        let lcp = 0;
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) lcp = Math.max(lcp, e.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        setTimeout(() => {
          const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
          const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
          const sum = (ext: RegExp) => res.filter((r) => ext.test(r.name)).reduce((n, r) => n + r.transferSize, 0);
          resolve({ fcp: Math.round(fcp), lcp: Math.round(lcp), js: sum(/\.js(\?|$)/), css: sum(/\.css(\?|$)/) });
        }, 1500);
      }),
  );
  const loadTasks = await longTasks(page);

  // 2. Instalação da Bíblia (Web Worker) + índice de busca (Web Worker).
  const t0 = Date.now();
  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: 'Aplicativo pronto para uso offline!' })).toBeVisible({ timeout: 200_000 });
  const installMs = Date.now() - t0;
  const installTasks = await longTasks(page);

  // 3. Busca (consulta comum, com milhares de resultados).
  await page.goto('/busca');
  const input = page.getByRole('searchbox', { name: 'Buscar na Bíblia' });
  const t1 = Date.now();
  await input.fill('senhor');
  await input.press('Enter');
  await expect(page.getByTestId('search-count')).toContainText('versículos encontrados');
  const searchMs = Date.now() - t1;
  const searchTasks = await longTasks(page);

  // 4. Troca de capítulo no leitor (Salmo 118: 176 versículos).
  await page.goto('/biblia/sl/117');
  await expect(page.getByTestId('reader-title')).toHaveText('Salmos 117');
  const t2 = Date.now();
  await page.getByTestId('next-chapter').click();
  await expect(page.locator('#v176')).toBeAttached();
  const chapterMs = Date.now() - t2;
  const readerTasks = await longTasks(page);

  const metrics = {
    perfil: isMobile ? 'celular (CPU 4× mais lenta)' : 'desktop',
    carregamento: { fcpMs: load.fcp, lcpMs: load.lcp, jsKB: Math.round(load.js / 1024), cssKB: Math.round(load.css / 1024) },
    instalacao: { totalMs: installMs, tarefasLongasMs: installTasks },
    busca: { senhorMs: searchMs, tarefasLongasMs: searchTasks },
    leitor: { salmo118Ms: chapterMs, tarefasLongasMs: readerTasks },
    tarefasLongasNoCarregamentoMs: loadTasks,
  };
  console.log(JSON.stringify(metrics));
  await testInfo.attach('metricas.json', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });

  // Limites (generosos para a máquina de CI; os valores reais vão no relatório).
  expect(load.js / 1024).toBeLessThan(200); // JS transferido no primeiro acesso
  expect(load.lcp).toBeLessThan(isMobile ? 4000 : 2500);
  // A instalação roda em Web Workers: a interface não pode travar por muito tempo.
  expect(Math.max(0, ...installTasks)).toBeLessThan(isMobile ? 600 : 200);
  expect(searchMs).toBeLessThan(isMobile ? 3000 : 1500);
  expect(chapterMs).toBeLessThan(isMobile ? 3000 : 1500);
});
