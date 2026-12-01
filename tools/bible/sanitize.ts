/**
 * Regras genéricas de limpeza do texto bíblico.
 *
 * Princípios: nunca inventar texto; apenas remover artefatos de digitalização
 * e de marcação que não fazem parte da tradução. Cada regra é contabilizada e
 * listada no relatório de dados.
 */

export interface SanitizeRule {
  readonly id: string;
  readonly description: string;
  readonly apply: (text: string) => string;
}

export const SANITIZE_RULES: readonly SanitizeRule[] = [
  {
    id: 'soft-hyphen',
    description: 'Remove hífens invisíveis (U+00AD) herdados da diagramação.',
    apply: (t) => t.replace(/­/g, ''),
  },
  {
    id: 'ver-nota',
    description: 'Remove o marcador "(ver nota)": as notas não fazem parte do conjunto de dados.',
    apply: (t) => t.replace(/\s*\(\s*ver nota\s*\)/gi, ''),
  },
  {
    id: 'accent-apostrophe',
    description: 'Corrige crase/acento digitados como apóstrofo: "A’" → "À", "E’" → "É", "O ’" → "Ó".',
    apply: (t) =>
      t
        .replace(/\bA’/g, 'À')
        .replace(/\bE’/g, 'É')
        .replace(/\bO ’\s*/g, 'Ó '),
  },
  {
    id: 'underscore',
    description: 'Remove sublinhados de marcação em torno de palavras acrescentadas: "_(dar)_" → "(dar)".',
    apply: (t) => t.replace(/_\(/g, ' (').replace(/\)_/g, ') ').replace(/_/g, ''),
  },
  {
    id: 'trailing-footnote-digit',
    description: 'Remove chamada de nota de rodapé colada ao fim do versículo (ex.: "disse:1").',
    apply: (t) => t.replace(/(?<=[\p{L}.,;:!?"])\d(?=\s*$)/u, ''),
  },
  {
    id: 'ocr-lh',
    description: 'Corrige "I" maiúsculo lido no lugar de "l" em pronomes enclíticos ("disse-Ihes" → "disse-lhes").',
    apply: (t) => t.replace(/-Ih(e|es|o|os|a|as)\b/g, '-lh$1'),
  },
  {
    id: 'whitespace',
    description: 'Normaliza espaços (duplos, nas pontas).',
    apply: (t) => t.replace(/\s+/g, ' ').trim(),
  },
  {
    id: 'space-before-punctuation',
    description: 'Remove espaço antes de pontuação e depois de "(" (ex.: "isto ?" → "isto?").',
    apply: (t) => t.replace(/\s+([,.;:!?)])/g, '$1').replace(/\(\s+/g, '('),
  },
];

export interface SanitizeStats {
  /** Quantos versículos cada regra alterou. */
  readonly counts: Record<string, number>;
  /** Até 5 exemplos (antes/depois) por regra. */
  readonly examples: Record<string, { ref: string; before: string; after: string }[]>;
}

export function createSanitizeStats(): SanitizeStats {
  const counts: Record<string, number> = {};
  const examples: Record<string, { ref: string; before: string; after: string }[]> = {};
  for (const r of SANITIZE_RULES) {
    counts[r.id] = 0;
    examples[r.id] = [];
  }
  return { counts, examples };
}

/** Aplica todas as regras em ordem, registrando estatísticas. */
export function sanitizeVerse(text: string, ref = '', stats?: SanitizeStats): string {
  let current = text;
  for (const rule of SANITIZE_RULES) {
    const next = rule.apply(current);
    if (next !== current && stats) {
      stats.counts[rule.id]++;
      if (stats.examples[rule.id].length < 5) {
        stats.examples[rule.id].push({ ref, before: current, after: next });
      }
    }
    current = next;
  }
  // As regras de espaço podem reabrir casos; uma segunda passada garante idempotência.
  return SANITIZE_RULES.reduce((t, r) => r.apply(t), current);
}

/** Padrões que NÃO podem restar no texto final. */
export const RESIDUAL_PATTERNS: readonly { id: string; pattern: RegExp }[] = [
  { id: 'ver-nota', pattern: /ver nota/i },
  { id: 'chaves-colchetes', pattern: /[{}[\]]/ },
  { id: 'marcacao', pattern: /[*_®’­]/ },
  { id: 'espaco-duplo', pattern: / {2}/ },
  { id: 'espaco-antes-pontuacao', pattern: / [,.;:!?)]/ },
];
