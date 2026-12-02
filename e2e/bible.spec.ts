import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, chromium, expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { downloadPng, pngSize, waitForAppShellCached, waitForBibleReady } from './helpers';

test.describe('Motor bíblico (G3)', () => {
  test('instala a Bíblia completa e confirma o uso offline', async ({ page }) => {
    await page.goto('/');
    await waitForBibleReady(page);
    await expect(page.getByTestId('bible-counts')).toContainText('73 livros · 1.334 capítulos · 35.591 versículos');
    await expect(page.getByTestId('check-bible')).toHaveAttribute('data-state', 'ok');
    await expect(page.getByTestId('check-shell')).toHaveAttribute('data-state', 'ok');
  });

  test('navega: Antigo Testamento → Gênesis → capítulo 1 → próximo capítulo', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia');
    await page.getByRole('tab', { name: 'Antigo Testamento' }).click();
    await page.getByRole('link', { name: /^Gênesis/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gênesis');
    await page.getByRole('link', { name: 'Gênesis capítulo 1', exact: true }).click();
    await expect(page.getByTestId('reader-title')).toHaveText('Gênesis 1');
    await expect(page.locator('#v1')).toContainText('No princípio criou Deus o céu e a terra.');
    await page.getByTestId('next-chapter').click();
    await expect(page.getByTestId('reader-title')).toHaveText('Gênesis 2');
  });

  test('atravessa livros: Gênesis 50 → Êxodo 1 e Ester 16 → 1 Macabeus 1', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia/gn/50');
    await page.getByTestId('next-chapter').click();
    await expect(page.getByTestId('reader-title')).toHaveText('Êxodo 1');
    await page.goto('/biblia/est/16');
    await page.getByTestId('next-chapter').click();
    await expect(page.getByTestId('reader-title')).toHaveText('1 Macabeus 1');
  });

  test('escolhe versículos: Novo Testamento → João 3 → 16 a 18', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia');
    await page.getByRole('tab', { name: 'Novo Testamento' }).click();
    await page.getByRole('link', { name: /^João/ }).first().click();
    await page.getByRole('radio', { name: 'Escolher versículos' }).click();
    await page.getByRole('link', { name: 'João capítulo 3', exact: true }).click();
    await page.getByRole('button', { name: 'Versículo 16', exact: true }).click();
    await page.getByRole('button', { name: 'Versículo 18', exact: true }).click();
    await expect(page.getByTestId('read-selection')).toHaveText(/Ler João 3:16-18/);
    await page.getByTestId('read-selection').click();
    await expect(page).toHaveURL(/\/biblia\/jo\/3\?v=16-18$/);
    const v16 = page.locator('#v16');
    await expect(v16).toContainText('Porque Deus amou de tal modo o mundo');
    await expect(v16).toBeInViewport();
  });

  test('busca rápida de livros', async ({ page }) => {
    await page.goto('/biblia');
    await page.getByLabel('Buscar livro').fill('rom');
    await expect(page.locator('main a[href^="/biblia/"]')).toHaveText(['Romanos16 capítulos']);
    await page.getByLabel('Buscar livro').fill('salmo');
    await expect(page.locator('main a[href="/biblia/sl"]')).toBeVisible();
  });

  test('seleciona versículos e copia com a referência', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'permissões de área de transferência');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await waitForBibleReady(page);
    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.locator('#v17').click();
    await expect(page.getByTestId('selection-label')).toHaveText('João 3:16-17');
    await page.getByRole('button', { name: 'Copiar' }).click();
    await expect(page.getByTestId('selection-label')).toHaveText('Texto copiado!');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain('16 Porque Deus amou de tal modo o mundo');
    expect(text).toContain('— João 3:16-17 (Bíblia Católica, trad. Pe. Matos Soares)');
  });

  test('retoma a leitura do ponto onde parou', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia/sl/118');
    await page.locator('#v100').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById('v100')!.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(1200);
    await page.goto('/');
    const card = page.getByTestId('continue-reading');
    await expect(card).toContainText(/Salmos 118:(9\d|10\d)/);
    await card.click();
    await expect(page.getByTestId('reader-title')).toHaveText('Salmos 118');
    await expect(page.locator('#v100')).toBeInViewport();
  });

  test('informa a lacuna conhecida de Esdras 6', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/biblia/esd/6');
    await expect(page.getByRole('note')).toContainText('os versículos 9 a 13 deste capítulo estão ausentes');
    await expect(page.locator('[data-verse]')).toHaveCount(17);
  });

  test('telas de navegação e leitura sem violações graves (axe)', async ({ page }) => {
    await waitForBibleReady(page);
    for (const path of ['/biblia', '/biblia/sl', '/biblia/jo/3', '/biblia/jo/3/versiculos', '/offline']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${path}: ${v.id} — ${v.help} (${v.nodes.length})`)).toEqual([]);
    }
  });
});

test.describe('Offline após fechar o navegador (roteiro obrigatório)', () => {
  test('instala online, fecha o navegador, reabre sem internet e lê', async ({ baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'executado uma vez (contexto persistente próprio)');
    test.setTimeout(180_000);
    const userDataDir = mkdtempSync(join(tmpdir(), 'biblia-diaria-e2e-'));
    let context: BrowserContext | undefined;
    try {
      // 1–3. Abre com internet e aguarda a instalação dos dados.
      context = await chromium.launchPersistentContext(userDataDir, { baseURL, viewport: { width: 1280, height: 800 } });
      let page = context.pages()[0] ?? (await context.newPage());
      await page.goto('/');
      await waitForBibleReady(page);
      await waitForAppShellCached(page);
      // 4–5. Fecha completamente o navegador.
      await context.close();

      // 6. Reabre já sem internet.
      context = await chromium.launchPersistentContext(userDataDir, { baseURL, viewport: { width: 1280, height: 800 }, offline: true });
      page = context.pages()[0] ?? (await context.newPage());
      await page.goto('/');
      await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
      await expect(page.locator('app-header').getByRole('status')).toHaveText('Offline');

      // 7. Realiza leitura (inclusive de capítulo nunca aberto antes).
      await page.goto('/biblia/ap/22');
      await expect(page.locator('#v21')).toHaveText(/A graça de Nosso Senhor Jesus Cristo seja com todos\. Amen\./);
      await page.goto('/biblia/jo/3/versiculos');
      await page.getByRole('button', { name: 'Versículo 16', exact: true }).click();
      await page.getByTestId('read-selection').click();
      await expect(page.locator('#v16')).toContainText('Porque Deus amou');
      await page.waitForTimeout(4_500); // tempo mínimo para contar como lida

      // 8. Leitura do dia e sorteio de passagem, sem internet.
      await page.goto('/diaria');
      await expect(page.getByTestId('daily-recorded')).toBeVisible({ timeout: 10_000 });
      await page.goto('/aleatorio?modo=trecho');
      await page.getByTestId('draw').click();
      await expect(page.getByTestId('random-ref')).toHaveText(/^.+ \d+:\d+-\d+$/);
      await expect(page.getByTestId('passage-text').locator('p').first()).toBeVisible();
      await page.waitForTimeout(4_500);

      // 12. Consulta o histórico, sem internet.
      await page.goto('/historico');
      await expect(page.getByTestId('stat-readings')).toHaveText('3');
      await expect(page.getByTestId('history-day')).toContainText('João 3:16');
      await expect(page.getByTestId('history-day')).toContainText('Aleatória');

      // 10. Cria e baixa uma imagem com versículo, sem internet.
      await page.goto('/imagem?p=jo.3.16');
      await expect(page.getByTestId('image-ref')).toHaveText('João 3:16');
      const { buf } = await downloadPng(page);
      expect(pngSize(buf)).toEqual({ width: 1080, height: 1920 });

      // 9. Busca versículos, sem internet.
      await page.goto('/busca?q="luz do mundo"');
      await expect(page.getByTestId('search-count')).toHaveText('3 versículos encontrados');

      // 11. Favorita uma passagem, sem internet.
      await page.goto('/biblia/sl/22');
      await page.locator('#v1').click();
      await page.getByTestId('selection-favorite').click();
      await expect(page.locator('#v1').getByTestId('favorite-mark')).toBeVisible();

      // 13. Cria uma anotação, sem internet.
      await page.getByTestId('selection-annotate').click();
      await page.getByRole('dialog').getByLabel('Sua anotação').fill('Anotação feita sem internet.');
      await page.getByTestId('save-annotation').click();
      await expect(page.getByTestId('annotation-note')).toContainText('Anotação feita sem internet.');
      await page.goto('/favoritos');
      await expect(page.getByTestId('favorite-item')).toContainText('Salmos 22:1');

      await page.goto('/offline');
      // Reconfere os 71 arquivos no cache e o armazenamento: sob carga pode passar de 10 s.
      await expect(page.getByRole('heading', { name: 'Aplicativo pronto para uso offline!' })).toBeVisible({ timeout: 30_000 });
      await context.close();
    } finally {
      // Fecha o navegador antes de apagar o perfil (no Windows, arquivos abertos impedem a remoção)
      // e não deixa a limpeza esconder a falha original do teste.
      await context?.close().catch(() => undefined);
      try {
        rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
      } catch {
        /* pasta temporária: o sistema a remove depois */
      }
    }
  });
});
