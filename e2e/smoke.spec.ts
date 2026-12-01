import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Smoke: layout e navegação', () => {
  test('abre o início sem erros de console', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('/');
    await expect(page).toHaveTitle('Bíblia Diária');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Bom dia|Boa tarde|Boa noite/);
    await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('mostra a navegação adequada ao dispositivo', async ({ page, isMobile }) => {
    await page.goto('/');
    const bottom = page.locator('app-bottom-navigation nav');
    const side = page.locator('app-side-navigation nav');
    if (isMobile) {
      await expect(bottom).toBeVisible();
      await expect(side).toBeHidden();
    } else {
      await expect(side).toBeVisible();
      await expect(bottom).toBeHidden();
    }
  });

  test('navega pelos destinos principais', async ({ page, isMobile }) => {
    await page.goto('/');
    // Espera o app inicializar antes de clicar (sob carga, o primeiro clique podia se perder).
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const nav = page.locator(isMobile ? 'app-bottom-navigation nav' : 'app-side-navigation nav');
    const destinations: [string, RegExp, string][] = [
      ['Bíblia', /\/biblia$/, 'Bíblia'],
      ['Aleatório', /\/aleatorio$/, 'Surpreenda-me com a Palavra'],
      ['Favoritos', /\/favoritos$/, 'Favoritos'],
      ['Ajustes', /\/ajustes$/, 'Ajustes'],
      ['Início', /\/$/, ''],
    ];
    for (const [label, url, heading] of destinations) {
      await nav.getByRole('link', { name: label, exact: true }).click();
      await expect(page).toHaveURL(url);
      if (heading) await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    }
  });

  test('tema escolhido persiste após recarregar', async ({ page }) => {
    await page.goto('/ajustes');
    await page.getByText('Sépia', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sepia');
    await expect(page.getByRole('radio', { name: 'Sépia' })).toBeChecked();
  });

  test('sem violações de acessibilidade graves (axe)', async ({ page }) => {
    for (const path of ['/', '/ajustes']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${path}: ${v.id} — ${v.help}`)).toEqual([]);
    }
  });
});
