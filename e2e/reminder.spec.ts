import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { waitForAppShellCached, waitForBibleReady } from './helpers';

// O Chromium headless "shell" padrão sempre nega notificações; o Chromium
// completo (modo headless novo) permite, como um navegador real.
test.use({ channel: 'chromium' });

test.describe('Lembrete diário (G7)', () => {
  test('ativa, mostra o aviso no horário, some após a leitura e gera o calendário', async ({ page, context }) => {
    await context.grantPermissions(['notifications']);
    await page.clock.setFixedTime(new Date(2026, 11, 10, 8, 0));
    await waitForBibleReady(page);
    await page.goto('/ajustes');
    await page.getByTestId('reminder-toggle').check();
    await page.getByTestId('reminder-time').fill('06:30');
    await page.getByTestId('reminder-time').dispatchEvent('change');
    await expect(page.getByTestId('reminder-permission')).toContainText('Notificações permitidas');
    await expect(page.getByTestId('reminder-status')).toContainText('a partir das 06:30');

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reminder-ics').click()]);
    expect(download.suggestedFilename()).toBe('leitura-diaria.ics');
    const ics = readFileSync(await download.path(), 'utf8');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('DTSTART:20261211T063000');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toMatch(/\r\n$/);

    // Passou das 06:30 e ainda não leu: aviso na tela inicial.
    await page.goto('/');
    await expect(page.getByTestId('reminder-banner')).toContainText('Está na hora da sua leitura diária!');
    await page.getByTestId('reminder-banner').getByRole('link', { name: 'Ler agora' }).click();
    await expect(page.getByTestId('daily-recorded')).toBeVisible({ timeout: 10_000 });
    await page.goto('/');
    await expect(page.getByText('Alimente sua fé diariamente.')).toBeVisible();
    await expect(page.getByTestId('reminder-banner')).toHaveCount(0);
    await expectNoSerious(page, '/ajustes');
  });

  test('Service Worker: o lembrete em segundo plano lê o IndexedDB e notifica uma vez por dia', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Service Worker exposto pelo Playwright só no Chromium');
    await context.grantPermissions(['notifications']);
    await waitForBibleReady(page);
    await waitForAppShellCached(page);
    await page.goto('/ajustes');
    await page.getByTestId('reminder-toggle').check();
    await page.getByTestId('reminder-time').fill('06:00');
    await page.getByTestId('reminder-time').dispatchEvent('change');
    await expect(page.getByTestId('reminder-status')).toContainText('06:00');
    await page.evaluate(() => indexedDB.open('biblia-diaria')); // garante o banco aberto pelo app
    const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));

    const run = (iso: string) =>
      sw.evaluate(async (when) => {
        const s = self as unknown as {
          BD_REMINDER: { check(now: Date): Promise<string> };
          registration: ServiceWorkerRegistration;
        };
        const result = await s.BD_REMINDER.check(new Date(when));
        const notes = await s.registration.getNotifications({ tag: 'leitura-diaria' });
        return { result, count: notes.length, body: notes[0]?.body ?? '' };
      }, iso);

    // Hoje o app já lembrou (aviso na tela ao ativar). Amanhã: antes do horário nada; depois, notifica uma vez.
    const today = new Date();
    const at = (h: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, h, 0).toISOString();
    expect((await run(at(5))).result).toBe('skip');
    const shown = await run(at(9));
    expect(shown.result).toBe('shown');
    expect(shown.body).toBe('Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé.');
    expect((await run(at(10))).result).toBe('skip');
  });
});

async function expectNoSerious(page: import('@playwright/test').Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${label}: ${v.id} — ${v.help} (${v.nodes.length})`)).toEqual([]);
}
