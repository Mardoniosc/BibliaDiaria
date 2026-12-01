import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { getCatalogBook } from '../src/app/core/data/book-catalog';
import { DAILY_PLAN } from '../src/app/core/data/daily-plan';
import { waitForBibleReady } from './helpers';

/** Leitura esperada para uma data, calculada como o app faz (índice = dia desde 1970 % tamanho). */
function expectedDailyLabel(y: number, m: number, d: number): string {
  const day = Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
  const [ref] = DAILY_PLAN[day % DAILY_PLAN.length];
  const [, id, chapter, range] = /^(\S+) (\d+)(?::(\S+))?$/.exec(ref)!;
  const name = getCatalogBook(id)!.name;
  return range ? `${name} ${chapter}:${range.replace(/^(\d+)-\1$/, '$1')}` : `${name} ${chapter}`;
}

/** Último caractere significativo de um texto encerra frase? */
const ENDS_SENTENCE = /[.!?…]["'”’»)\]]*$/;

const MODE_IDS: Record<string, string> = {
  'Um versículo': 'versiculo',
  'Pequeno trecho': 'trecho',
  'Passagem maior': 'passagem',
  'Capítulo completo': 'capitulo',
};

async function draw(page: Page, mode: string): Promise<string> {
  const current = page.getByTestId('random-ref');
  const before = (await current.count()) ? ((await current.textContent()) ?? '') : '';
  const radio = page.locator(`input[name="modo"][value="${MODE_IDS[mode]}"]`);
  if (!(await radio.isChecked())) {
    await page.getByText(mode, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`modo=${MODE_IDS[mode]}`));
  }
  await expect(radio).toBeChecked();
  await page.getByTestId('draw').click();
  const heading = page.getByTestId('random-ref');
  await expect(heading).not.toHaveText(before);
  await expect(heading).toBeFocused();
  return (await heading.textContent())!.trim();
}

test.describe('Leitura diária, sorteio e histórico (G4)', () => {
  test('a leitura do dia segue a programação e é a mesma ao reabrir', async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 25, 8, 0));
    await waitForBibleReady(page);
    const label = expectedDailyLabel(2026, 12, 25);

    await page.goto('/');
    await expect(page.getByTestId('daily-card-ref')).toHaveText(label);
    await page.getByRole('link', { name: 'Ler passagem' }).click();
    await expect(page).toHaveURL(/\/diaria$/);
    await expect(page.getByTestId('daily-ref')).toHaveText(label);
    await expect(page.getByTestId('passage-text').locator('p').first()).toBeVisible();
    await expect(page.getByTestId('daily-recorded')).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(page.getByTestId('daily-ref')).toHaveText(label);
    await expect(page.getByTestId('daily-recorded')).toBeVisible();

    // "Ler no capítulo" abre o leitor no intervalo do dia.
    await page.getByTestId('open-in-reader').click();
    await expect(page).toHaveURL(/\/biblia\/[^/]+\/\d+(\?v=[\d-]+&origem=diaria|\?origem=diaria)$/);
  });

  test('sorteia nos 4 modos sem cortar frases e sem repetir em sequência', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/aleatorio');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Surpreenda-me com a Palavra');

    const singles = new Set<string>();
    for (let k = 0; k < 4; k++) {
      const ref = await draw(page, 'Um versículo');
      expect(ref).toMatch(/^.+ \d+:\d+$/);
      expect(singles.has(ref)).toBe(false);
      singles.add(ref);
      const verses = page.getByTestId('passage-text').locator('p');
      await expect(verses).toHaveCount(1);
      expect((await verses.last().textContent())!.trim()).toMatch(ENDS_SENTENCE);
    }

    for (const [mode, min, max] of [
      ['Pequeno trecho', 2, 5],
      ['Passagem maior', 6, 15],
    ] as const) {
      const ref = await draw(page, mode);
      expect(ref).toMatch(/^.+ \d+:\d+-\d+$/);
      const count = await page.getByTestId('passage-text').locator('p').count();
      expect(count).toBeGreaterThanOrEqual(min);
      expect(count).toBeLessThanOrEqual(max);
      const first = (await page.getByTestId('passage-text').locator('p').first().textContent())!.replace(/^\d+/, '').trim();
      expect(first[0]).toBe(first[0].toLocaleUpperCase('pt-BR'));
      expect((await page.getByTestId('passage-text').locator('p').last().textContent())!.trim()).toMatch(ENDS_SENTENCE);
    }

    const chapter = await draw(page, 'Capítulo completo');
    expect(chapter).toMatch(/^.+ \d+$/);
    await expect(page).toHaveURL(/modo=capitulo&p=[a-z0-9]+\.\d+$/);

    // A passagem sorteada continua na tela ao recarregar (fica na URL).
    await page.reload();
    await expect(page.getByTestId('random-ref')).toHaveText(chapter);
  });

  test('histórico registra as leituras e conta a sequência de dias', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/historico');
    await expect(page.getByText('Nenhuma leitura registrada ainda.')).toBeVisible();

    await page.goto('/diaria');
    await expect(page.getByTestId('daily-recorded')).toBeVisible({ timeout: 10_000 });
    await page.goto('/aleatorio?modo=trecho');
    await draw(page, 'Pequeno trecho');
    await page.waitForTimeout(4_500);
    await page.goto('/biblia/sl/22');
    await page.waitForTimeout(4_500);

    await page.goto('/historico');
    await expect(page.getByTestId('stat-streak')).toHaveText('1');
    await expect(page.getByTestId('stat-days')).toHaveText('1');
    await expect(page.getByTestId('stat-readings')).toHaveText('3');
    const today = page.getByTestId('history-day');
    await expect(today).toHaveCount(1);
    await expect(today.locator('li')).toHaveCount(3);
    await expect(today).toContainText('Leitura do dia');
    await expect(today).toContainText('Aleatória');
    await expect(today).toContainText('Salmos 22');
    await expect(page.getByText('Você já leu hoje. Continue assim!')).toBeVisible();

    // Retomada: o atalho volta ao último ponto lido (Salmos 22).
    await page.getByTestId('continue-reading').click();
    await expect(page.getByTestId('reader-title')).toHaveText('Salmos 22');

    await page.goto('/');
    await expect(page.getByTestId('recent-readings').locator('li')).toHaveCount(3);
    await expect(page.getByTestId('stat-streak')).toHaveText('1');
  });

  test('telas de leitura sem violações graves (axe)', async ({ page }) => {
    await waitForBibleReady(page);
    await page.goto('/aleatorio');
    await draw(page, 'Pequeno trecho');
    const slug = new URL(page.url()).search;
    for (const path of ['/', '/diaria', `/aleatorio${slug}`, '/historico']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(300);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${path}: ${v.id} — ${v.help} (${v.nodes.length})`)).toEqual([]);
    }
  });
});
