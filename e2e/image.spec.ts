import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { downloadPng, pngSize, waitForBibleReady } from './helpers';

/** Quantidade de cores distintas na prévia (imagem não está vazia). */
async function previewColors(page: Page): Promise<number> {
  return page.getByTestId('image-preview').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 16) colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return colors.size;
  });
}

async function choose(page: Page, group: string, label: string): Promise<void> {
  await page.getByRole('group', { name: group }).getByText(label, { exact: true }).click();
}

test.describe('Gerador de imagens (G5)', () => {
  test('gera PNG nas dimensões exatas dos 4 formatos', async ({ page }, testInfo) => {
    await waitForBibleReady(page);
    await page.goto('/imagem?p=jo.3.16');
    await expect(page.getByTestId('image-ref')).toHaveText('João 3:16');
    const formats = [
      ['Instagram Stories', 1080, 1920],
      ['Instagram Feed', 1080, 1080],
      ['Status do WhatsApp', 1080, 1920],
      ['Paisagem', 1200, 630],
    ] as const;
    for (const [label, width, height] of formats) {
      await choose(page, 'Formato', label);
      await expect(page.getByTestId('image-preview')).toHaveAttribute('aria-label', new RegExp(`${label}$`));
      const { buf, name } = await downloadPng(page);
      expect(name).toBe('biblia-diaria-joao-3-16.png');
      expect(pngSize(buf)).toEqual({ width, height });
      expect(buf.length).toBeGreaterThan(20_000);
      await expect(page.getByTestId('generated-size')).toHaveText(`${width} × ${height}`);
      expect(await previewColors(page)).toBeGreaterThan(50);
      await testInfo.attach(`imagem-${label}.png`, { body: buf, contentType: 'image/png' });
    }
  });

  test('todos os fundos, fontes e elementos desenham a prévia', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/imagem?p=sl.22.1-4');
    for (const bg of ['Degradê roxo', 'Degradê dourado', 'Minimalista', 'Montanhas ao amanhecer', 'Mar ao entardecer', 'Campo de trigo', 'Céu estrelado']) {
      await choose(page, 'Fundo', bg);
      await expect(page.getByTestId('image-preview')).toHaveAttribute('aria-label', new RegExp(bg));
      expect(await previewColors(page), bg).toBeGreaterThan(20);
    }
    for (const font of ['Playfair itálico', 'Garamond', 'Lora itálico', 'Montserrat', 'Inter']) await choose(page, 'Fonte', font);
    await page.getByLabel('Moldura').check();
    await page.getByLabel('Data').check();
    await page.getByLabel('Assinatura (opcional)').fill('@familia');
    await choose(page, 'Elementos visuais', 'Bíblia');
    await page.locator('label[title="Alinhar à esquerda"]').click();
    await expect(page.getByRole('radio', { name: 'Alinhar à esquerda' })).toBeChecked();
    const { buf } = await downloadPng(page);
    expect(pngSize(buf)).toEqual({ width: 1080, height: 1920 });
  });

  test('passagem longa demais: avisa e não exporta texto cortado', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/imagem?p=sl.118');
    await expect(page.getByTestId('image-too-long')).toBeVisible();
    await expect(page.getByTestId('download')).toBeDisabled();
    await expect(page.getByTestId('share-image')).toBeDisabled();
    await page.getByRole('link', { name: 'Escolher versículos' }).click();
    await expect(page).toHaveURL(/\/biblia\/sl\/118\/versiculos$/);
  });

  test('compartilhar: sem suporte a arquivos, baixa a imagem', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true });
    });
    await waitForBibleReady(page);
    await page.goto('/imagem?p=fl.4.13');
    const { buf } = await downloadPng(page, 'share-image');
    expect(pngSize(buf).width).toBe(1080);
    await expect(page.getByTestId('image-feedback')).toHaveText('Este navegador não compartilha imagens: o arquivo foi baixado.');
  });

  test('lembra a personalização e abre a partir da leitura do dia e do leitor', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/');
    await page.getByTestId('daily-create-image').click();
    await expect(page).toHaveURL(/\/imagem\?p=[a-z0-9.-]+&origem=diaria$/);
    await choose(page, 'Fundo', 'Mar ao entardecer');
    await choose(page, 'Formato', 'Instagram Feed');
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByRole('radio', { name: /Mar ao entardecer/ })).toBeChecked();
    await expect(page.getByRole('radio', { name: /Instagram Feed/ })).toBeChecked();
    await page.getByTestId('back-to-reading').click();
    await expect(page).toHaveURL(/\/diaria$/);

    await page.goto('/biblia/jo/3');
    await page.locator('#v16').click();
    await page.locator('#v17').click();
    await page.getByTestId('selection-image').click();
    await expect(page).toHaveURL(/\/imagem\?p=jo\.3\.16-17$/);
    await expect(page.getByTestId('image-ref')).toHaveText('João 3:16-17');
  });

  test('tela de criação de imagem sem violações graves (axe)', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/imagem?p=jo.3.16');
    await expect(page.getByTestId('image-ref')).toBeVisible();
    await page.getByTestId('generate').click();
    await expect(page.getByTestId('generated')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id} — ${v.help} (${v.nodes.length})`)).toEqual([]);
  });
});
