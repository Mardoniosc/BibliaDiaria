# Bíblia Diária

PWA *offline-first* de leitura bíblica diária. Não tem backend, cadastro, rastreamento nem APIs externas: depois do primeiro acesso, tudo funciona **sem internet**, e os dados pessoais ficam **só no aparelho**.

> ⚠️ **Direitos autorais:** a tradução do Pe. Matos Soares (1956) só entra em domínio público em **1º/01/2028**. Leia [docs/guia-publicacao.md](docs/guia-publicacao.md) **antes de publicar** o aplicativo.

## Funcionalidades

* **Leitura do dia:** 444 passagens curadas, todas conferidas contra o texto no build. A passagem é a mesma durante o dia todo.
* **"Surpreenda-me com a Palavra":** sorteio de um versículo, de um trecho de 2 a 5 versículos, de uma passagem de 6 a 15 ou de um capítulo inteiro, **sem cortar frases** e sem repetir em sequência.
* **Bíblia completa navegável:** AT/NT → livro → capítulo → versículos, com busca rápida de livros, capítulo anterior e seguinte (inclusive entre livros) e retomada do ponto de leitura.
* **Leitor:** ajuste de fonte e espaçamento, temas claro, escuro e sépia, e o menu do versículo com favoritar, anotar, copiar, compartilhar e criar imagem.
* **Gerador de imagens** (Canvas, 100% local):
  * 4 formatos: Stories, Feed, Status e Paisagem;
  * 11 fundos, incluindo paisagens desenhadas no próprio app;
  * 6 fontes e elementos decorativos;
  * ajuste automático do texto;
  * PNG em alta qualidade, com download ou compartilhamento.
* **Favoritos e anotações**, com pesquisa.
* **Histórico:** dias seguidos, total de dias e passagens lidas.
* **Busca offline:** índice construído em Web Worker; palavras, expressões entre aspas e referências ("Jo 3,16", "1 Cor 13"). "Salmos 23" indica também o Sl 22, pela diferença entre a numeração hebraica e a da Vulgata.
* **Lembrete diário:** aviso no app, notificação em segundo plano onde o navegador permite e evento de calendário (.ics).
* **Backup e restauração** em JSON, validados, com opção de mesclar ou substituir.
* **PWA:** instalação em Android, iOS e desktop; atualização com um toque; uso offline verificado (Bíblia, app e busca).

## Tecnologias

Angular 22 (standalone, Signals, zoneless), TypeScript, Tailwind CSS 4, Angular CDK (diálogos acessíveis), Lucide Icons, Dexie (IndexedDB), Angular Service Worker, Vitest e Playwright (com axe-core).

O PrimeNG não é usado: a licença dele passou a ser comercial na versão 21.1. Veja [G2](docs/G2-relatorio.md).

## Requisitos

* Node.js 22.22+, 24.15+ ou 26+
* npm 11+

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm start` | Servidor de desenvolvimento em http://localhost:4200 (sem Service Worker) |
| `npm run build` | Build de produção em `dist/biblia-diaria/browser` (gera os dados bíblicos antes) |
| `npm run serve:dist` | Serve o build em http://localhost:4300, com Service Worker, compressão e cabeçalhos de produção |
| `npm run bible:build` | Gera `public/bible/v1/` a partir da fonte, com sanitização e errata, e valida a programação diária |
| `npm run test:tools` | Testes do pipeline de dados (com os dados reais) e do lembrete do Service Worker |
| `npm run test:ci` | Testes unitários e de integração (Vitest) |
| `npm run e2e` | Build + testes E2E (Playwright: celular e desktop, acessibilidade, offline) |
| `npm run e2e:perf` | Build + auditoria de desempenho (sozinha, para medidas confiáveis; CPU 4× mais lenta no perfil celular) |
| `npm run icons` | Regenera os ícones PNG da PWA a partir de `public/icons/icon.svg` |

Na primeira execução dos testes E2E, instale os navegadores com `npx playwright install chromium`. Os testes de lembrete usam o Chromium completo (`channel: 'chromium'`).

## Estrutura

```
data-source/biblia-db/     fonte original (intocada, hash conferido)
tools/bible/               pipeline: sanitização, errata, validação, programação diária
tools/serve-dist.mjs       servidor estático do build (testes e validação local)
public/                    ícones, manifest, sw.js e reminder-sw.js (Service Worker)
src/app/
  core/
    bible/                 importador (Web Worker), regras de passagens completas
    data/                  catálogo dos 73 livros, programação da leitura do dia
    db/                    Dexie (AppDb) e migrações versionadas
    image/                 templates, ajuste de texto e renderização das imagens
    search/                tokenização, índice invertido, referências
    reminder/  backup/     regras do lembrete; formato e restauração do backup
    services/              serviços Angular (dados, leitura, sorteio, histórico, busca…)
    workers/               Web Workers (instalação da Bíblia, índice de busca)
  features/                telas (lazy loading): início, leitura do dia, sorteio, Bíblia,
                           leitor, imagem, favoritos, histórico, anotações, busca, ajustes, offline
  layout/  shared/         estrutura, navegação, componentes, diálogos, ícones
e2e/                       testes Playwright
.github/workflows/         publicação automática no GitHub Pages a cada push na master
deploy/                    configurações prontas: Netlify, Vercel, Nginx, Apache
docs/                      relatórios de cada etapa e guias
```

## Publicação automática (GitHub Pages)

Cada push na branch `master` roda os testes e, se todos passarem, publica o app em **https://biblia.servicosmsc.com.br** pelo GitHub Pages (`.github/workflows/deploy-pages.yml`). Para ativar, abra no repositório **Settings → Pages**, escolha **Source: GitHub Actions** e informe o domínio próprio em **Custom domain**. Detalhes e limitações estão no [guia de publicação](docs/guia-publicacao.md#31-github-pages-publicação-automática-a-cada-push). Leia antes o aviso de direitos autorais.

## Documentação

* [Guia de instalação](docs/guia-instalacao.md) (Android, iOS e desktop), para quem vai usar o app.
* [Guia de build e publicação](docs/guia-publicacao.md): hospedagem estática HTTPS, cabeçalhos e compressão.
* [Relatório de validação offline](docs/relatorio-validacao-offline.md).
* [Relatório dos dados bíblicos](docs/relatorio-dados.md): sanitização, errata e lacunas de numeração.
* Relatórios das etapas:
  * [G1 — análise e arquitetura](docs/G1-analise-e-arquitetura.md);
  * [G2](docs/G2-relatorio.md), [G3](docs/G3-relatorio.md), [G4](docs/G4-relatorio.md), [G5](docs/G5-relatorio.md), [G6](docs/G6-relatorio.md), [G7](docs/G7-relatorio.md) e [G8](docs/G8-relatorio.md).

## Texto bíblico

Bíblia Católica, tradução do Pe. Manuel de Matos Soares (1956). Os dados vêm de [Dancrf/biblia-db](https://github.com/Dancrf/biblia-db) e são exibidos **exatamente como na fonte**. Há apenas a sanitização de marcações e uma errata documentada: nenhum texto é inventado e nenhum versículo é renumerado sem justificativa, como mostra o [relatório dos dados](docs/relatorio-dados.md).

## Privacidade

O app não tem cadastro, cookies, analytics ou servidor. Leituras, favoritos, anotações e configurações ficam no IndexedDB do aparelho e só saem dele por backup exportado pelo próprio usuário.
