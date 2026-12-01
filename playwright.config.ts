import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env['E2E_PORT'] ?? 4300);

/**
 * Os testes E2E rodam contra o BUILD DE PRODUÇÃO (o Service Worker só é
 * habilitado em produção). Rode `npm run e2e`, que faz o build antes.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  // Vários testes instalam a Bíblia completa (≈4,6 MB) em contexto novo.
  timeout: 90_000,
  // Sob carga (muitos testes em paralelo instalando a Bíblia), reabrir o navegador
  // offline e iniciar o Service Worker pode passar de 5 s.
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } },
  ],
  webServer: {
    command: `node tools/serve-dist.mjs ${PORT}`,
    // Habilita a simulação de "nova versão publicada" usada no teste de atualização.
    env: { E2E_HOOKS: '1' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 30_000,
  },
});
