/**
 * Gera os dados bíblicos publicados pelo app.
 *
 *   npm run bible:build        (roda automaticamente antes de build/start)
 *
 * Entrada : data-source/biblia-db/{biblia,listalivros}.json (hash conferido)
 * Saída   : public/bible/v1/manifest.json
 *           public/bible/v1/books/<id>.<hash>.json   (73 arquivos)
 *           docs/relatorio-dados.md                  (relatório determinístico)
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BOOK_CATALOG } from '../../src/app/core/data/book-catalog.ts';
import {
  BIBLE_DATA_FORMAT,
  type BibleBookFile,
  type BibleManifest,
  type BibleManifestBook,
} from '../../src/app/core/models/bible-data-file.model.ts';
import type { ErrataFile } from './errata.ts';
import { validateDailyPlan } from './daily-plan-check.ts';
import { runPipeline, type PipelineResult } from './pipeline.ts';
import { SANITIZE_RULES } from './sanitize.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE_DIR = join(ROOT, 'data-source', 'biblia-db');
const OUT_DIR = join(ROOT, 'public', 'bible', 'v1');
const REPORT = join(ROOT, 'docs', 'relatorio-dados.md');

export const SOURCE = {
  repository: 'https://github.com/Dancrf/biblia-db',
  commit: 'c5feefffc2d940efa7b11c49445c52ea1426d6a4',
  sha256: {
    'biblia.json': '9d1a81755dcfddebfcb962c11d1746c20c53c0c3753657c5ffa5bbcd99094ac6',
    'listalivros.json': 'e3dfe67673a9d6693a3acbf77999e15b30087bce1dc7964ea3ad9bb2bec14b2a',
  },
} as const;

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

function readVerified(name: keyof typeof SOURCE.sha256): Buffer {
  const buf = readFileSync(join(SOURCE_DIR, name));
  const hash = sha256(buf);
  if (hash !== SOURCE.sha256[name]) {
    throw new Error(`${name}: SHA-256 diferente do esperado (${hash}). A fonte foi alterada?`);
  }
  return buf;
}

export function loadInputs(): { source: unknown; list: { livro: string; quantidadeCap: number }[]; errata: ErrataFile } {
  return {
    source: JSON.parse(readVerified('biblia.json').toString('utf8')),
    list: JSON.parse(readVerified('listalivros.json').toString('utf8')),
    errata: JSON.parse(readFileSync(join(ROOT, 'tools', 'bible', 'errata.json'), 'utf8')),
  };
}

function emit(result: PipelineResult): BibleManifest {
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(join(OUT_DIR, 'books'), { recursive: true });
  const entries: BibleManifestBook[] = [];
  for (const [i, book] of result.books.entries()) {
    const file: BibleBookFile = {
      format: BIBLE_DATA_FORMAT,
      id: book.id,
      chapters: book.chapters.map((c) => ({
        c: c.c,
        v: c.verses.map((v) => [v.n, v.t] as const),
        ...(c.note ? { note: c.note } : {}),
      })),
    };
    const json = JSON.stringify(file);
    const hash = sha256(json);
    const name = `books/${book.id}.${hash.slice(0, 10)}.json`;
    writeFileSync(join(OUT_DIR, name), json, 'utf8');
    entries.push({
      id: book.id,
      order: i + 1,
      file: name,
      sha256: hash,
      bytes: Buffer.byteLength(json, 'utf8'),
      chapters: book.chapters.length,
      verses: book.chapters.reduce((n, c) => n + c.verses.length, 0),
    });
  }
  const manifest: BibleManifest = {
    format: BIBLE_DATA_FORMAT,
    dataVersion: sha256(entries.map((e) => e.sha256).join(':')).slice(0, 16),
    translation: {
      name: 'Bíblia Católica',
      translator: 'Pe. Manuel de Matos Soares',
      edition: '1956',
    },
    source: { repository: SOURCE.repository, commit: SOURCE.commit, sha256: SOURCE.sha256['biblia.json'] },
    totals: { ...result.totals, bytes: entries.reduce((n, e) => n + e.bytes, 0) },
    books: entries,
  };
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1), 'utf8');
  return manifest;
}

function report(result: PipelineResult, manifest: BibleManifest, errata: ErrataFile): string {
  const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
  const lines: string[] = [];
  lines.push('# Relatório dos dados bíblicos');
  lines.push('');
  lines.push('> Gerado automaticamente por `npm run bible:build`. Não edite manualmente.');
  lines.push('');
  lines.push('## Fonte');
  lines.push('');
  lines.push(`* Repositório: ${SOURCE.repository} @ \`${SOURCE.commit.slice(0, 7)}\``);
  lines.push(`* \`biblia.json\` SHA-256: \`${SOURCE.sha256['biblia.json']}\``);
  lines.push(`* Tradução: ${manifest.translation.name}, ${manifest.translation.translator} (${manifest.translation.edition})`);
  lines.push(`* Versão dos dados gerados: \`${manifest.dataVersion}\``);
  lines.push('');
  lines.push('## Totais');
  lines.push('');
  lines.push('| | Fonte | Publicado |');
  lines.push('|---|---|---|');
  lines.push(`| Livros | ${result.sourceTotals.books} | ${result.totals.books} |`);
  lines.push(`| Capítulos | ${result.sourceTotals.chapters} | ${result.totals.chapters} |`);
  lines.push(`| Registros de versículo | ${result.sourceTotals.verses} | ${result.totals.verses} |`);
  lines.push(`| Tamanho | — | ${kb(manifest.totals.bytes)} em ${manifest.books.length} arquivos |`);
  lines.push('');
  lines.push('A diferença de registros vem apenas da errata (duplicatas removidas, registros divididos unidos e notas removidas).');
  lines.push('');
  lines.push('## Sanitização automática');
  lines.push('');
  lines.push('| Regra | Versículos alterados | Descrição |');
  lines.push('|---|---|---|');
  for (const r of SANITIZE_RULES) lines.push(`| \`${r.id}\` | ${result.sanitize.counts[r.id]} | ${r.description} |`);
  lines.push('');
  for (const r of SANITIZE_RULES) {
    const ex = result.sanitize.examples[r.id];
    if (!ex.length) continue;
    lines.push(`<details><summary><code>${r.id}</code> — exemplos</summary>`);
    lines.push('');
    for (const e of ex.slice(0, 3)) {
      lines.push(`* **${e.ref}**: «${e.before}» → «${e.after}»`);
    }
    lines.push('');
    lines.push('</details>');
    lines.push('');
  }
  lines.push('## Errata (correções pontuais)');
  lines.push('');
  lines.push('| Id | Operação | Referência | Motivo |');
  lines.push('|---|---|---|---|');
  for (const op of errata.operations) {
    const book = BOOK_CATALOG.find((b) => b.id === op.book)!;
    const ref = `${book.abbr} ${op.chapter}${'verse' in op ? `,${op.verse}` : ''}`;
    lines.push(`| \`${op.id}\` | ${op.op} | ${ref} | ${op.reason.replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
  lines.push('## Numeração com lacunas (preservada)');
  lines.push('');
  lines.push(
    `A tradução funde alguns versículos (ex.: Gn 15,3 contém o v. 4). A numeração original é mantida. ${result.gaps.length} capítulos têm lacunas ou não começam no versículo 1:`,
  );
  lines.push('');
  const byBook = new Map<string, string[]>();
  for (const g of result.gaps) {
    const desc = g.first !== 1 ? `${g.chapter} (começa no v. ${g.first})` : `${g.chapter} (sem ${g.missing.join(', ')})`;
    byBook.set(g.book, [...(byBook.get(g.book) ?? []), desc]);
  }
  for (const [id, list] of byBook) {
    lines.push(`* **${BOOK_CATALOG.find((b) => b.id === id)!.name}**: ${list.join('; ')}`);
  }
  lines.push('');
  lines.push('## Salmos');
  lines.push('');
  lines.push(
    'O saltério segue a numeração da Vulgata/Septuaginta (ex.: o Salmo "O Senhor me apascenta" é o 22, que corresponde ao 23 na numeração hebraica). Algumas marcações de versículo da numeração hebraica, como "(10,1)", fazem parte do texto da fonte e foram mantidas.',
  );
  lines.push('');
  return lines.join('\n');
}

export function buildBible(): BibleManifest {
  const { source, list, errata } = loadInputs();
  const result = runPipeline(source, list, errata);
  const planErrors = validateDailyPlan(result.books);
  if (planErrors.length > 0) {
    throw new Error(`Programação diária inválida:\n  ${planErrors.join('\n  ')}`);
  }
  const manifest = emit(result);
  mkdirSync(dirname(REPORT), { recursive: true });
  writeFileSync(REPORT, report(result, manifest, errata), 'utf8');
  return manifest;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t0 = Date.now();
  const m = buildBible();
  console.log(
    `✓ Bíblia gerada: ${m.totals.books} livros, ${m.totals.chapters} capítulos, ${m.totals.verses} versículos, ` +
      `${(m.totals.bytes / 1024 / 1024).toFixed(2)} MB, versão ${m.dataVersion} (${Date.now() - t0} ms)`,
  );
}
