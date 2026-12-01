/**
 * Gera os ícones PNG da PWA a partir de public/icons/icon.svg usando o
 * Chromium do Playwright (sem dependências extras).
 *
 *   npm run icons
 *
 * Saídas: icon-{72..512}.png (purpose "any"), maskable-{192,512}.png
 * (com margem de segurança), apple-touch-icon.png (180) e favicon-32.png.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const iconsDir = join(root, 'public', 'icons');
const svg = readFileSync(join(iconsDir, 'icon.svg'), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const targets = [
  ...[72, 96, 128, 144, 152, 192, 384, 512].map((size) => ({ file: `icon-${size}x${size}.png`, size, radius: 0.22, pad: 0 })),
  { file: 'maskable-192x192.png', size: 192, radius: 0, pad: 0.1 },
  { file: 'maskable-512x512.png', size: 512, radius: 0, pad: 0.1 },
  { file: 'apple-touch-icon.png', size: 180, radius: 0, pad: 0 },
  { file: 'favicon-32.png', size: 32, radius: 0.22, pad: 0 },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  const inner = Math.round(t.size * (1 - 2 * t.pad));
  const offset = Math.round((t.size - inner) / 2);
  // Ícones maskable: fundo contínuo e arte reduzida dentro da zona segura (80%).
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<!doctype html><html><body style="margin:0;width:${t.size}px;height:${t.size}px;background:${t.pad ? '#16233f' : 'transparent'}">
    <img src="${dataUrl}" style="position:absolute;left:${offset}px;top:${offset}px;width:${inner}px;height:${inner}px;border-radius:${t.radius * 100}%"></body></html>`);
  await page.waitForFunction(() => document.images[0]?.complete);
  await page.screenshot({ path: join(iconsDir, t.file), omitBackground: !t.pad, clip: { x: 0, y: 0, width: t.size, height: t.size } });
  console.log('✓', t.file);
}
await browser.close();
