/**
 * Servidor estático mínimo para o build de produção (usado pelos testes E2E e
 * para validar a PWA localmente). Sem dependências externas.
 *
 *   node tools/serve-dist.mjs [porta]
 *
 * - Serve dist/biblia-diaria/browser
 * - Fallback de SPA: rotas sem extensão retornam index.html
 * - Cabeçalhos de cache equivalentes aos recomendados para produção
 *
 * Apenas para os testes E2E (variável E2E_HOOKS=1): requisições com o cookie
 * "bd-e2e-release=<nome>" recebem uma "nova versão" do app — index.html com
 * <meta name="bd-build" content="<nome>"> e o ngsw.json com o hash SHA-1
 * correspondente —, simulando uma publicação real apenas para aquele
 * navegador de teste (sem afetar os demais testes em paralelo).
 */
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../dist/biblia-diaria/browser', import.meta.url)));
const port = Number(process.argv[2] ?? process.env.PORT ?? 4300);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const NO_CACHE = new Set(['/index.html', '/ngsw.json', '/ngsw-worker.js', '/sw.js', '/reminder-sw.js', '/safety-worker.js', '/manifest.webmanifest']);

const E2E_HOOKS = process.env.E2E_HOOKS === '1';

/** Nome da "versão nova" pedida pelo teste (cookie), ou null. */
function e2eRelease(req) {
  if (!E2E_HOOKS) return null;
  const m = /(?:^|;\s*)bd-e2e-release=([a-z0-9-]{1,20})/.exec(req.headers.cookie ?? '');
  return m ? m[1] : null;
}

function releasedIndex(name) {
  return readFileSync(join(root, 'index.html'), 'utf8').replace('</head>', `<meta name="bd-build" content="${name}"></head>`);
}

function releasedManifest(name) {
  const manifest = JSON.parse(readFileSync(join(root, 'ngsw.json'), 'utf8'));
  manifest.hashTable['/index.html'] = createHash('sha1').update(releasedIndex(name)).digest('hex');
  return JSON.stringify(manifest);
}

if (!existsSync(join(root, 'index.html'))) {
  console.error(`Build não encontrado em ${root}. Rode "npm run build" antes.`);
  process.exit(1);
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  let file = normalize(join(root, pathname));
  if (!file.startsWith(root + sep) && file !== root) {
    res.writeHead(403).end();
    return;
  }
  const isFile = existsSync(file) && statSync(file).isFile();
  if (!isFile) {
    if (extname(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    pathname = '/index.html';
    file = join(root, 'index.html');
  }
  const headers = {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': NO_CACHE.has(pathname) ? 'no-cache' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  };
  const release = e2eRelease(req);
  if (release && (pathname === '/index.html' || pathname === '/ngsw.json')) {
    res.writeHead(200, { ...headers, 'Cache-Control': 'no-cache' });
    res.end(pathname === '/index.html' ? releasedIndex(release) : releasedManifest(release));
    return;
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
}).listen(port, () => {
  console.log(`Bíblia Diária (produção) em http://localhost:${port}`);
});
