import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

import { waitForAppShellCached, waitForBibleReady } from './helpers';

test.describe('PWA: atualização, cache e instalação (G7)', () => {
  test('nova versão publicada → "Atualizar app" → recarrega na nova versão', async ({ page, context, baseURL }) => {
    await page.goto('/');
    await waitForAppShellCached(page);
    await expect(page.locator('meta[name="bd-build"]')).toHaveCount(0);

    // Publica uma "nova versão" só para este navegador.
    await context.addCookies([{ name: 'bd-e2e-release', value: 'v2', url: baseURL! }]);
    await page.reload();
    const update = page.locator('app-header').getByRole('button', { name: 'Atualizar app' });
    await expect(update).toBeVisible({ timeout: 30_000 });
    // A versão em uso continua sendo a antiga até o usuário escolher atualizar.
    await expect(page.locator('meta[name="bd-build"]')).toHaveCount(0);
    await update.click();
    await expect(page.locator('meta[name="bd-build"]')).toHaveAttribute('content', 'v2');
    await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
  });

  test('conexão lenta: a tela acompanha o download do app até "pronto para uso offline"', async ({ page, context, baseURL }) => {
    test.setTimeout(240_000);
    // Cada arquivo do app demora 1,5 s (conexão lenta). O congelamento visto no site publicado
    // (arquivos chegando só depois que a tela parou de conferir) é coberto no teste unitário de
    // OfflineService.watchAppShell; aqui se confere o fluxo completo numa rede lenta.
    await context.addCookies([{ name: 'bd-e2e-slow', value: '1500', url: baseURL! }]);
    const t0 = Date.now();
    await page.goto('/offline');
    await expect(page.getByTestId('check-shell')).toHaveAttribute('data-state', 'pending', { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Aplicativo pronto para uso offline!' })).toBeVisible({ timeout: 200_000 });
    await expect(page.getByTestId('check-shell')).toHaveAttribute('data-state', 'ok');
    const seconds = Math.round((Date.now() - t0) / 1000);
    test.info().annotations.push({ type: 'duração', description: `${seconds} s até ficar pronto` });
    expect(seconds).toBeGreaterThan(15); // o cenário realmente excede a janela antiga de 15 s
  });

  test('Ajustes: verificar atualizações e orientação de instalação', async ({ page }) => {
    await page.goto('/');
    await waitForAppShellCached(page);
    await page.goto('/ajustes');
    await page.getByTestId('check-updates').click();
    await expect(page.getByTestId('update-message')).toHaveText('Você já está na versão mais recente.');
    await expect(page.getByTestId('install-row')).toContainText(/Instalar aplicativo|Instalado|menu do navegador/);
  });

  test('auditoria: Cache Storage com o app shell e IndexedDB completo e coerente', async ({ page }) => {
    await waitForBibleReady(page);
    const total = await waitForAppShellCached(page);
    expect(total).toBeGreaterThan(20);
    const audit = await page.evaluate(async () => {
      const cacheNames = await caches.keys();
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('biblia-diaria');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const count = (store: string) =>
        new Promise<number>((resolve) => {
          const r = db.transaction(store).objectStore(store).count();
          r.onsuccess = () => resolve(r.result);
        });
      const get = (store: string, key: string) =>
        new Promise<unknown>((resolve) => {
          const r = db.transaction(store).objectStore(store).get(key);
          r.onsuccess = () => resolve(r.result);
        });
      const result = {
        cacheNames,
        stores: Array.from(db.objectStoreNames).sort(),
        version: db.version,
        books: await count('books'),
        chapters: await count('chapters'),
        verses: await count('verses'),
        terms: await count('search_index'),
        ready: ((await get('meta', 'bibleReady')) as { value: { dataVersion: string } }).value.dataVersion,
        index: ((await get('meta', 'searchIndex')) as { value: { dataVersion: string } }).value.dataVersion,
      };
      db.close();
      return result;
    });
    expect(audit.cacheNames.some((n) => n.includes('ngsw') && n.includes('app-shell'))).toBe(true);
    expect(audit.cacheNames.some((n) => n.includes('fonts-and-icons'))).toBe(true);
    expect(audit.stores).toEqual([
      'annotations', 'books', 'chapters', 'daily_readings', 'favorites', 'meta', 'reading_history', 'search_index', 'settings', 'verses',
    ]);
    expect([audit.books, audit.chapters, audit.verses]).toEqual([73, 1334, 35591]);
    expect(audit.terms).toBeGreaterThan(25_000);
    expect(audit.index).toBe(audit.ready);
  });
});

test.describe('Backup e restauração (G7)', () => {
  test('exporta, rejeita arquivo inválido e restaura em outro aparelho (mesclar e substituir)', async ({ page, browser }, testInfo) => {
    await waitForBibleReady(page);
    // Dados pessoais: um favorito e uma anotação.
    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.getByTestId('selection-favorite').click();
    await page.getByTestId('selection-annotate').click();
    await page.getByRole('dialog').getByLabel('Sua anotação').fill('Anotação do backup.');
    await page.getByTestId('save-annotation').click();
    await expect(page.getByTestId('annotation-note')).toBeVisible();

    await page.goto('/ajustes');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
    expect(download.suggestedFilename()).toMatch(/^biblia-diaria-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backupPath = testInfo.outputPath('backup.json');
    await download.saveAs(backupPath);
    const json = JSON.parse(readFileSync(backupPath, 'utf8'));
    expect(json.format).toBe('biblia-diaria-backup');
    expect(json.data.favorites).toHaveLength(1);
    expect(json.data.annotations[0].content).toBe('Anotação do backup.');
    expect(JSON.stringify(json)).not.toContain('"verses"'); // a Bíblia não entra no backup
    await expect(page.getByTestId('backup-status')).toContainText('1 favorito, 1 anotação');

    // "Outro aparelho": contexto novo, sem dados.
    const other = await browser.newContext();
    const page2 = await other.newPage();
    await waitForBibleReady(page2);
    await page2.goto('/ajustes');

    const invalid = testInfo.outputPath('invalido.json');
    writeFileSync(invalid, JSON.stringify({ format: 'outro-app', data: {} }));
    await page2.getByTestId('backup-file').setInputFiles(invalid);
    await expect(page2.getByTestId('backup-error')).toHaveText('O arquivo não é um backup da Bíblia Diária.');

    // Um registro adulterado é ignorado, o resto é aceito.
    const tampered = testInfo.outputPath('adulterado.json');
    writeFileSync(
      tampered,
      JSON.stringify({ ...json, data: { ...json.data, favorites: [...json.data.favorites, { id: 'x', bookId: 'zz', chapter: 1 }] } }),
    );
    await page2.getByTestId('backup-file').setInputFiles(tampered);
    await expect(page2.getByTestId('backup-summary')).toContainText('1 favorito, 1 anotação');
    await expect(page2.getByTestId('backup-preview')).toContainText('1 registro inválido será ignorado');
    await page2.getByTestId('backup-restore').click();
    await expect(page2.getByTestId('backup-status')).toContainText('Restauração concluída (mesclada)');
    await page2.goto('/favoritos');
    await expect(page2.getByTestId('favorite-item')).toContainText('João 3:16');
    await page2.goto('/anotacoes');
    await expect(page2.getByTestId('annotation-content')).toHaveText('Anotação do backup.');

    // Mesclar de novo não duplica; substituir pede confirmação.
    await page2.goto('/ajustes');
    await page2.getByTestId('backup-file').setInputFiles(backupPath);
    await page2.getByText('Substituir tudo').click();
    await page2.getByTestId('backup-restore').click();
    const confirm = page2.getByRole('alertdialog', { name: 'Substituir todos os dados?' });
    await expect(confirm).toBeVisible();
    await confirm.getByTestId('confirm').click();
    await expect(page2.getByTestId('backup-status')).toContainText('Restauração concluída (substituída)');
    await page2.goto('/favoritos');
    await expect(page2.getByTestId('favorite-item')).toHaveCount(1);
    await other.close();
  });
});
