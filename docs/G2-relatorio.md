# G2 — Fundação do projeto: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

| Área | Entrega |
|---|---|
| Projeto | Angular **22.3** (standalone, zoneless, OnPush por padrão), TypeScript 6, Node 26 |
| Estilo | Tailwind CSS 4 com tokens semânticos (`bg-canvas`, `text-ink`, `border-line`, `bg-brand`…) e 3 temas: claro, escuro e sépia (`data-theme` em `<html>`). O tema é aplicado antes da primeira pintura, sem "flash". |
| Fontes | Auto-hospedadas com `@fontsource` (OFL): Inter, Lora, Cormorant Garamond, EB Garamond, Playfair Display e Montserrat. Só o subconjunto latino é baixado previamente pelo Service Worker. |
| Ícones | `@lucide/angular` (componentes standalone, só os ícones usados entram no bundle) |
| Layout | Navegação inferior no mobile (Início, Bíblia, Aleatório, Favoritos, Ajustes); lateral no desktop (≥ 1024 px), com os itens extras Leitura do dia, Buscar, Histórico e Anotações. O cabeçalho tem indicador offline, busca, troca de tema e aviso de atualização do app. Inclui link "Pular para o conteúdo" e áreas seguras (`safe-area-inset`). |
| Rotas | 13 rotas *lazy* com títulos de página (`Página · Bíblia Diária`) |
| PWA | `@angular/service-worker`, `manifest.webmanifest` em pt-BR com atalhos, ícones `any` + `maskable` + `apple-touch-icon` gerados a partir de um SVG próprio, e `sw.js` que estende o `ngsw-worker.js` (base para os lembretes do G7). O app shell, todos os chunks, as fontes e os ícones são baixados previamente. |
| IndexedDB | Dexie 4, esquema v1 com as tabelas `books`, `chapters`, `verses`, `search_index`, `favorites`, `reading_history`, `annotations`, `daily_readings`, `settings` e `meta`. Há um mecanismo de migrações versionadas (`core/db/migrations.ts`). |
| Serviços | `SettingsService` (signals + IndexedDB, com validação), `StorageService` (`persist`/`estimate`), `OfflineService` (conectividade, estado do SW, atualização), `PageTitleStrategy` |
| Telas | O **Início** mostra saudação, data e atalhos. **Ajustes** funciona por completo: tema, fonte, espaçamento, status do SW e armazenamento. As demais telas exibem um aviso explícito de "Em desenvolvimento — etapa Gx", sem dados simulados. |
| Ferramentas | `tools/serve-dist.mjs` (servidor estático do build, com fallback de SPA e cabeçalhos de cache) e `tools/icons/generate-icons.mjs` |

## Decisão técnica: PrimeNG não foi adotado

O PrimeNG mudou de licença a partir da 21.1/22.x: passou da MIT para a "PrimeUI License", **comercial e com exigência de chave**. Sem a chave, o app pode exibir um aviso de licença. O briefing pede o PrimeNG apenas "quando agregar valor". Neste projeto ele traria risco de licença e peso extra, então **não foi adotado**. Diálogos, drawers e menus serão feitos com **Angular CDK (MIT)** + Tailwind, a partir do G3. O pacote `@angular/cdk` já está instalado.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Build de produção | `npm run build` | ✅ inicial 474 kB brutos / **113 kB transferidos** |
| Unitários + integração (Vitest + fake-indexeddb) | `npm run test:ci` | ✅ **26/26** em 5 arquivos |
| E2E (Playwright, Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **16/16** |

Cobertura dos testes:

* **IndexedDB:** esquema e versão; consultas por índice composto; capítulos com lacunas na numeração; persistência de favoritos, histórico, anotações, configurações e meta; dias distintos do histórico; dados mantidos ao reabrir o banco.
* **Configurações:** padrões; validação (intervalos, tema, horário, preferências de imagem); persistência; aplicação no documento; leitura das configurações salvas.
* **Layout/rotas:** navegação inferior com os 5 itens na ordem pedida; `aria-current`; todas as rotas carregam sua página; ciclo de temas; slider de fonte grava no IndexedDB.
* **E2E:** abre sem erros de console; navegação adequada a mobile e desktop; navegação entre os destinos; tema persiste após recarregar; **axe sem violações graves**; manifest e ícones válidos; **Service Worker ativo**; **app shell e rotas lazy abrem com a rede desligada**.

## Problemas identificados e corrigidos

1. `@apply` de classes próprias não funciona no Tailwind 4. As classes passaram a ser declaradas com `@utility`.
2. No mobile, o logo sumia porque havia dois SVGs com o mesmo `id` de gradiente, e um deles estava oculto. Agora cada instância tem IDs únicos.
3. A data aparecia como "Terça-Feira, 1 De Dezembro". Corrigido para capitalizar só a primeira letra.
4. O teste offline falhava por iniciar antes de o ngsw terminar o download prévio. Agora o teste espera **todos** os arquivos `prefetch` estarem no Cache Storage.
   * **Lição para o G3:** o SW estar ativo e controlando a página **não** garante o modo offline. A tela "pronto para uso offline" vai verificar o cache e o IndexedDB, e não apenas o registro do SW.

## Pendências e observações

* O `main` tem 441 kB brutos, dos quais Dexie ocupa ~133 kB, porque as configurações vêm do IndexedDB já na inicialização. A transferência é de 107 kB com gzip, dentro do orçamento. A otimização fica para o G8, se necessário.
* O npm 11 bloqueia scripts de instalação por padrão (aviso sobre `esbuild`, `lmdb`, `msgpackr-extract`). O build funciona normalmente, porque o esbuild usa o binário da plataforma.
* O status do SW em Ajustes mostra "Desativado (modo de desenvolvimento)" ao rodar `ng serve`. Isso é esperado: o SW só existe no build de produção (`npm run build && npm run serve:dist`).

## Critério de aprovação do G3

* O pipeline `tools/bible` gera 73 livros, um `manifest.json` com SHA-256 e um relatório de build com todas as correções da errata.
* A instalação em Web Worker mostra progresso, pode ser retomada e grava 73 livros e 1.334 capítulos verificados no IndexedDB. A flag `bibleReady` só é gravada depois dessa verificação.
* A navegação AT/NT → livro → capítulo → versículos e a leitura de capítulo funcionam com **rede desligada** (E2E).
* Testes de integração da importação e da validação passam.
