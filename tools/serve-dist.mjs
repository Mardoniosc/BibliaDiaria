/**
 * Servidor estático mínimo para o build de produção (usado pelos testes E2E e
 * para validar a PWA localmente). Sem dependências externas.
 *
 *   node tools/serve-dist.mjs [porta]
 *
 * - Serve dist/biblia-diaria/browser
 * - Fallback de SPA: rotas sem extensão retornam index.html
 * - Cabeçalhos de cache equivalentes aos recomendados para produção
 * - Compressão brotli/gzip dos arquivos de texto (como qualquer hospedagem de produção)
 *
 * Apenas para os testes E2E (variável E2E_HOOKS=1): requisições com o cookie
 * "bd-e2e-release=<nome>" recebem uma "nova versão" do app — index.html com
 * <meta name="bd-build" content="<nome>"> e o ngsw.json com o hash SHA-1
 * correspondente —, simulando uma publicação real apenas para aquele
 * navegador de teste (sem afetar os demais testes em paralelo).
 * O cookie "bd-e2e-slow=<ms>" atrasa os arquivos do app (js, css, fontes,
 * ícones), simulando uma conexão real lenta.
 */
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createBrotliCompress, createGzip, constants as zlib } from 'node:zlib';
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

/** Tipos que valem a pena comprimir (imagens e fontes woff2 já são comprimidas). */
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt']);

function encoder(req, ext) {
  if (!COMPRESSIBLE.has(ext)) return null;
  const accept = String(req.headers['accept-encoding'] ?? '');
  if (/\bbr\b/.test(accept)) return { name: 'br', stream: () => createBrotliCompress({ params: { [zlib.BROTLI_PARAM_QUALITY]: 5 } }) };
  if (/\bgzip\b/.test(accept)) return { name: 'gzip', stream: () => createGzip({ level: 6 }) };
  return null;
}

const NO_CACHE = new Set(['/index.html', '/ngsw.json', '/ngsw-worker.js', '/sw.js', '/reminder-sw.js', '/safety-worker.js', '/manifest.webmanifest', '/bible/v1/manifest.json']);

const E2E_HOOKS = process.env.E2E_HOOKS === '1';

/** Nome da "versão nova" pedida pelo teste (cookie), ou null. */
function e2eRelease(req) {
  if (!E2E_HOOKS) return null;
  const m = /(?:^|;\s*)bd-e2e-release=([a-z0-9-]{1,20})/.exec(req.headers.cookie ?? '');
  return m ? m[1] : null;
}

/** Atraso (ms) pedido pelo teste para os arquivos do app, ou 0. */
function e2eSlow(req) {
  if (!E2E_HOOKS) return 0;
  const m = /(?:^|;\s*)bd-e2e-slow=(\d{1,4})/.exec(req.headers.cookie ?? '');
  return m ? Math.min(Number(m[1]), 5000) : 0;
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
  const slow = e2eSlow(req);
  if (slow && /\.(js|css|woff2?|png|svg)$/.test(new URL(req.url ?? '/', 'http://localhost').pathname)) {
    setTimeout(() => handle(req, res), slow);
    return;
  }
  handle(req, res);
}).listen(port, () => {
  console.log(`Bíblia Diária (produção) em http://localhost:${port}`);
});

function handle(req, res) {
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
    res.writeHead(200, { ...headers, 'Cache-Control': 'no-cache', 'Content-Encoding': 'identity' });
    res.end(pathname === '/index.html' ? releasedIndex(release) : releasedManifest(release));
    return;
  }
  const enc = encoder(req, extname(file));
  if (enc) {
    headers['Content-Encoding'] = enc.name;
    headers['Vary'] = 'Accept-Encoding';
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const body = createReadStream(file);
  if (enc) body.pipe(enc.stream()).pipe(res);
  else body.pipe(res);
}
