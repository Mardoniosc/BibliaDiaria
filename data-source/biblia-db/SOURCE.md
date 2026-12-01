# Fonte dos dados bíblicos

| Item | Valor |
|---|---|
| Repositório | https://github.com/Dancrf/biblia-db |
| Commit | `c5feefffc2d940efa7b11c49445c52ea1426d6a4` (2026-03-14) |
| Tradução | Bíblia Católica — Pe. Manuel de Matos Soares (edição de 1956) |
| Licença do repositório | **Nenhuma declarada** |
| `biblia.json` SHA-256 | `9d1a81755dcfddebfcb962c11d1746c20c53c0c3753657c5ffa5bbcd99094ac6` |
| `listalivros.json` SHA-256 | `e3dfe67673a9d6693a3acbf77999e15b30087bce1dc7964ea3ad9bb2bec14b2a` |

Os arquivos são mantidos **byte a byte** como no repositório de origem. O pipeline
(`tools/bible/build-bible.ts`) confere esses hashes antes de processar.

Correções nunca são feitas nestes arquivos: ficam em `tools/bible/errata.json`
e nas regras de `tools/bible/sanitize.ts`, e cada uma é registrada em
`docs/relatorio-dados.md`.

**Direitos autorais:** a tradução ainda está protegida no Brasil e em Portugal até
31/12/2027. Veja a seção 1.4 de `docs/G1-analise-e-arquitetura.md` antes de publicar.
