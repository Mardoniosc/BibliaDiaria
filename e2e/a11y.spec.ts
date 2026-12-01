import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { waitForBibleReady } from './helpers';

/** Todas as telas do app (com dados reais carregados). */
const SCREENS = [
  '/',
  '/diaria',
  '/aleatorio?p=jo.3.16-18',
  '/biblia',
  '/biblia/jo',
  '/biblia/jo/3',
  '/biblia/jo/3/versiculos',
  '/biblia/esd/6',
  '/imagem?p=jo.3.16',
  '/favoritos',
  '/historico',
  '/anotacoes',
  '/busca?q=amor',
  '/ajustes',
  '/offline',
  '/rota-inexistente',
];

for (const theme of ['light', 'dark', 'sepia'] as const) {
  test(`axe (WCAG 2.1 AA) em todas as telas — tema ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript((t) => localStorage.setItem('bd-theme', t), theme);
    await waitForBibleReady(page);
    // Dados pessoais para as listas não ficarem vazias.
    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.getByTestId('selection-favorite').click();
    await page.getByTestId('selection-annotate').click();
    await page.getByRole('dialog').getByLabel('Sua anotação').fill('Anotação para a revisão de acessibilidade.');
    await page.getByTestId('save-annotation').click();
    await page.waitForTimeout(4_500); // registra a leitura no histórico

    const problems: string[] = [];
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.waitForTimeout(250);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
        problems.push(`${path}: ${v.id} — ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
      }
    }
    expect(problems).toEqual([]);
  });
}

test('teclado: pular para o conteúdo, foco ao trocar de tela, ler e selecionar versículos', async ({ page, isMobile }) => {
  await waitForBibleReady(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('button', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#conteudo')).toBeFocused();

  // Ao trocar de tela pelo menu, o foco vai para o conteúdo principal.
  const nav = page.locator(isMobile ? 'app-bottom-navigation nav' : 'app-side-navigation nav');
  await nav.getByRole('link', { name: 'Bíblia', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/biblia$/);
  await expect(page.locator('main#conteudo')).toBeFocused();

  // Leitor: versículos são botões acessíveis por teclado.
  await page.goto('/biblia/jo/3');
  const v16 = page.locator('#v16');
  await v16.focus();
  await page.keyboard.press('Enter');
  await expect(v16).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#v17').focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('selection-label')).toHaveText('João 3:16-17');
  await page.getByTestId('selection-favorite').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selection-favorite')).toHaveAttribute('aria-pressed', 'true');

  // Sorteio: grupo de rádios operável pelas setas; a busca não perde o foco ao digitar.
  await page.goto('/aleatorio');
  await page.getByRole('radio', { name: /Um versículo/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /Pequeno trecho/ })).toBeChecked();
  await page.goto('/busca');
  const input = page.getByRole('searchbox', { name: 'Buscar na Bíblia' });
  await input.focus();
  await page.keyboard.type('esperança', { delay: 60 });
  await expect(page).toHaveURL(/q=esperan/);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('esperança');
});

test('foco visível nos controles (indicador de foco presente)', async ({ page }) => {
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    return { tag: el.tagName, outline: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow };
  });
  expect(outline.outline !== 'none' && outline.width > 0 || outline.shadow !== 'none').toBe(true);
});
