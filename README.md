# Bíblia Diária

PWA *offline-first* de leitura bíblica diária: passagens do dia e aleatórias, Bíblia completa navegável, busca offline, favoritos, histórico, anotações e gerador de imagens com versículos. Não tem backend nem cadastro, e seus dados ficam só no dispositivo.

> Em desenvolvimento por etapas (gates). Veja [G1](docs/G1-analise-e-arquitetura.md), [G2](docs/G2-relatorio.md), [G3](docs/G3-relatorio.md), [G4](docs/G4-relatorio.md), [G5](docs/G5-relatorio.md), [G6](docs/G6-relatorio.md), [G7](docs/G7-relatorio.md) e o [relatório dos dados bíblicos](docs/relatorio-dados.md).

## Requisitos

* Node.js 22.22+, 24.15+ ou 26+
* npm 11+

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm start` | Servidor de desenvolvimento em http://localhost:4200 (sem Service Worker) |
| `npm run build` | Build de produção em `dist/biblia-diaria/browser` |
| `npm run serve:dist` | Serve o build de produção em http://localhost:4300 (com Service Worker) |
| `npm run bible:build` | Gera os dados bíblicos em `public/bible/v1/` (roda automaticamente antes de `build`/`start`) |
| `npm run test:tools` | Testes do pipeline de dados bíblicos (com os dados reais) |
| `npm run test:ci` | Testes unitários e de integração (Vitest) |
| `npm run e2e` | Build + testes E2E (Playwright: smartphone e desktop, incluindo offline) |
| `npm run icons` | Regenera os ícones PNG da PWA a partir de `public/icons/icon.svg` |

Na primeira execução dos testes E2E, instale o navegador com `npx playwright install chromium`.

## Texto bíblico

Bíblia Católica, tradução do Pe. Manuel de Matos Soares (1956). Os dados vêm de [Dancrf/biblia-db](https://github.com/Dancrf/biblia-db). Veja a seção de direitos autorais em [docs/G1-analise-e-arquitetura.md](docs/G1-analise-e-arquitetura.md) **antes de publicar** o aplicativo.
