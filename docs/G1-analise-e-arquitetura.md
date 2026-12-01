# Bíblia Diária — G1: Análise de dados e arquitetura

> Data da análise: 2026-12-01 · Fonte: `github.com/Dancrf/biblia-db`, commit `c5feeff` (2026-03-14)

## 1. Análise do repositório `biblia-db`

### 1.1 Conteúdo

| Item | Detalhe |
|---|---|
| `README.md` | 2 linhas. Diz que a tradução é de 1956, do Pe. Manuel de Matos Soares. **Não há arquivo de licença.** |
| `biblia.json` | 7,9 MB (5,45 MB minificado, **1,65 MB com gzip**). UTF-8 sem BOM, quebras de linha CRLF. |
| `listalivros.json` | 73 entradas `{ livro: "Gn", quantidadeCap: 50 }`. |
| `antigotestamento/` | 46 arquivos (`gn.json`, `ex.json`, …). |
| `novotestamento/` | 27 arquivos (`mt.json`, …, `act.json`, `ap.json`). |

**Cânon católico completo:** 73 livros, 1.334 capítulos e 35.624 entradas de versículo. Inclui os deuterocanônicos (Tobias, Judite, Sabedoria, Eclesiástico, Baruc e 1–2 Macabeus) e as partes gregas de Ester (16 capítulos) e Daniel (14 capítulos; Dn 3 tem 100 versículos).

### 1.2 Estrutura real dos dados

```jsonc
// biblia.json: array com 73 livros
[{ "livro": "Gênesis",
   "capitulos": [{ "capitulo": 1,
                   "versiculos": [{ "numero": 1, "texto": "No princípio criou Deus o céu e a terra." }] }] }]
```

* As chaves são uniformes em todos os níveis: `livro/capitulos`, `capitulo/versiculos` e `numero/texto`. `numero` e `capitulo` são sempre inteiros.
* O livro não tem um identificador próprio. A única chave é `livro`, o nome por extenso.

### 1.3 Inconsistências encontradas (todas verificadas por script)

| # | Problema | Ocorrências | Tratamento proposto |
|---|---|---|---|
| D1 | **A ordem de `listalivros.json` difere da de `biblia.json`.** No `biblia.json`, 1–2 Macabeus vêm depois de Ester. Na lista, vêm no fim do AT. Fazer o mapeamento por índice deslocaria 26 livros. | 26 livros | Catálogo próprio de livros, mapeado **por nome**. `listalivros.json` é usado apenas para conferir a contagem de capítulos. |
| D2 | **Os arquivos por livro diferem do `biblia.json`.** Têm o prefixo `"[1] "` no texto e espaços no final, e o livro de Atos se chama "Actos" nos arquivos e "Atos" no `biblia.json`. | 3.265 textos em 68 livros | **A fonte de verdade é o `biblia.json`.** Os arquivos por livro são gerados pelo nosso pipeline. |
| D3 | **Lacunas na numeração:** versículos ausentes, geralmente fundidos no anterior (ex.: Gn 15,3 contém o v. 4). | 108 capítulos; 39 em Eclo e 29 em Pr | A numeração real é preservada. O modelo aceita lacunas, e os intervalos usam só os números que existem. |
| D4 | **Números duplicados.** Há 4 cópias idênticas, 1 nota de rodapé inserida como versículo (Lc 9,41), 1 variante com erro ("E tempo" × "É tempo", Sl 118,126) e trechos que continuam o versículo anterior. | 21 casos | Errata versionada (`errata.json`) aplicada no build. Cada correção é justificada, e nenhum texto é inventado. |
| D5 | **Esdras 6 está corrompido:** os vv. 9–24 de Esd 4 aparecem intercalados com Esd 6,14–22, e Esd 6,9–13 estão ausentes. | 1 capítulo | Remover os versículos que duplicam Esd 4 e marcar a lacuna de 6,9–13. **Não vamos reconstruir o texto.** A limitação fica documentada. |
| D6 | O marcador `(ver nota)` aparece no texto, mas as notas não fazem parte do conjunto de dados. | 1.722 | Removido do texto exibido. |
| D7 | Chamadas de nota no fim do texto (`disse:1`), `_`, `*`, `{1:…}`, colchetes desbalanceados, hífen invisível (U+00AD), `®` no lugar de "es" ("lavrador®"). | ~45 | Sanitização com regras e errata, sempre registradas no relatório de build. |
| D8 | Espaços: 389 nas pontas, 6 duplos e 355 antes de pontuação (`isto ?`). | ~750 | Normalização automática. |
| D9 | **Salmos na numeração da Vulgata/LXX.** O Sl 22 é "O Senhor me apascenta", que é o 23 hebraico. O Sl 9 inclui o Sl 10 hebraico e traz as marcações `(10,1)`. Os Sl 115 e 147 começam nos versículos 10 e 12. | Todo o saltério | A numeração é mantida. A busca aceita a numeração hebraica (tabela fixa de correspondência) e informa a equivalência. |
| D10 | Nomes irregulares: "Livro de Job (Jó)", "Segunda Epístola**s** de S. João", "Epístola aos Galatas", "Epístola a Títo". | ~6 | Nomes de exibição curados no catálogo. O nome original é guardado em `sourceName`. |
| D11 | Ortografia luso-brasileira antiga ("Egipto", "Actos", "Davide") e "principio" sem acento (23 casos). | — | **O texto é mantido como está**, por fidelidade à tradução. |

**Sem problemas:** nenhum mojibake real (os 3 alertas eram "Á/Â" legítimos), nenhum caractere de controle, nenhum HTML, todo o texto em NFC e nenhum versículo vazio.

> Observação: em Jo 3,16, o texto desta tradução é *"Porque Deus amou de tal modo o mundo, que lhe deu seu Filho unigênito, para que todo o que crê nele não pereça, mas tenha a vida eterna."* Ele é diferente do exemplo do briefing. O app exibirá sempre o texto real.

### 1.4 Direitos autorais ⚠️ (ponto bloqueante para publicação)

* O repositório **não tem licença** (o campo `license` é `null` na API do GitHub). Sem licença, o padrão legal é "todos os direitos reservados" sobre a compilação.
* O Pe. Manuel de Matos Soares morreu em **1957**. No Brasil (Lei 9.610/98, art. 41) e em Portugal, a obra fica protegida por 70 anos a partir de 1º de janeiro do ano seguinte à morte. Com isso, a tradução **entra em domínio público em 1º de janeiro de 2028**. Hoje (dez/2026), ainda está protegida.
* As edições comerciais (Paulinas/Paulus) podem conter revisões editoriais com direitos próprios. O saltério deste conjunto ("Ao mestre do coro… De Davide", com referências hebraicas) parece vir de uma edição revisada, e não da Vulgata de 1956. Não foi possível confirmar isso.
* O README afirma que a tradução foi feita "do grego e hebraico". Na verdade, Matos Soares traduziu da Vulgata.

**Isto não é parecer jurídico.** Para uso pessoal e desenvolvimento, o risco é baixo. Para **publicar em hospedagem pública** antes de 2028, o caminho seguro é obter autorização da editora ou trocar o texto por uma tradução com licença livre. A arquitetura isola o texto em um pipeline com adaptador de fonte, então trocar de tradução não afeta o app.

## 2. Ambiente verificado

| Ferramenta | Versão | Observação |
|---|---|---|
| Node.js | 26.13.1 | Compatível com o Angular 22 (`engines: >=26.0.0`). |
| Angular | **22.3.0** (npm) | O CLI global é o 21.0.2. O projeto será criado com `npx @angular/cli@22`. |
| Tailwind CSS | 4.3.5 | Integração via PostCSS (`@tailwindcss/postcss`). |
| PrimeNG | 22.1.6 | **Não adotado (decisão do G2):** desde a 21.1 usa a licença comercial PrimeUI, com exigência de chave. Substituído por Angular CDK (MIT) + Tailwind. |
| Ícones | `@lucide/angular` 1.85 | O pacote antigo `lucide-angular` só suporta até o Angular 21. |
| Dexie | 4.4.7 | Funciona na thread principal e em Web Workers. |
| Testes | Vitest (runner padrão do Angular 22) + `fake-indexeddb`, Playwright 1.65 | |

## 3. Arquitetura

### 3.1 Visão geral

```
            BUILD (Node, offline)                          NAVEGADOR (offline-first)
┌─────────────────────────────────────┐      ┌──────────────────────────────────────────────────┐
│ data-source/biblia-db/biblia.json   │      │  Angular SW (ngsw) ── Cache Storage: app shell,  │
│        │ adapter (biblia-db)        │      │                       JS/CSS, fontes, ícones,    │
│        ▼                            │      │                       public/bible/**            │
│ sanitize + errata + validate        │      │                                                  │
│        ▼                            │      │  Install Worker (Web Worker)                     │
│ public/bible/v1/manifest.json       │ ───► │   fetch manifest → 73 livros → valida hash →     │
│ public/bible/v1/books/{id}.json ×73 │      │   Dexie bulkPut → índice de busca → progresso    │
│ docs/relatorio-dados.md             │      │                       ▼                          │
└─────────────────────────────────────┘      │  IndexedDB (Dexie): bíblia + dados pessoais      │
                                             │                       ▲                          │
                                             │  Services (signals) ◄─┘   Components (lazy)      │
                                             └──────────────────────────────────────────────────┘
```

### 3.2 Pipeline de dados (`tools/bible/`)

1. **Vendoring:** cópia do `biblia.json`, fixada no commit `c5feeff`, em `data-source/`, com o SHA-256 registrado. O runtime não depende do GitHub.
2. **Catálogo** `src/app/core/data/book-catalog.ts`. Para cada um dos 73 livros: `id` estável (`gn`, `ex`, …, `ap`), `order`, `testament` (`AT`/`NT`), `group` (Pentateuco, Históricos, Sapienciais, Proféticos, Evangelhos, Atos, Cartas, Apocalipse), `name` ("Gênesis", "Evangelho de João"), `abbr` ("Gn", "Jo", "Sl"), `aliases` (`sl`, `salmo`, `ps`, `joao`, `jo`…) e `sourceName`. Ele também é empacotado no bundle, para que a navegação apareça na hora.
3. **Sanitização (D6–D8) e errata (D4, D5, D7).** Cada alteração é registrada em `build-report.json`.
4. **Validação** (o build falha se alguma checagem não passar): 73 livros; contagem de capítulos igual à de `listalivros.json`, mapeada por nome; capítulos sequenciais; números de versículo estritamente crescentes depois da errata; texto não vazio; ausência de marcadores residuais; e todas as referências da leitura diária presentes nos dados.
5. **Saída:** `public/bible/v1/books/{id}.json` no formato compacto `{"id":"gn","c":[[[1,"No princípio…"],…],…]}`, mais um `manifest.json` com versão, contagens, tamanho e SHA-256 de cada livro. O total fica em ~5,4 MB bruto e ~1,7 MB transferido com gzip.

Usar arquivos por livro, e não um arquivo único, permite progresso real (73 passos), retomar uma instalação interrompida e não manter os 5 MB de uma vez na memória.

### 3.3 Instalação offline (critério de "pronto")

1. O app shell é servido e o Service Worker é registrado.
2. O **Install Worker** busca o `manifest`, baixa cada livro, confere o SHA-256 e faz `bulkPut` em transações por livro. Ele envia o progresso por `postMessage`, o que mantém a UI fluida. Se a instalação for interrompida, ela continua de onde parou (a tabela `meta` guarda os livros concluídos).
3. Na sequência, o worker constrói o **índice de busca** e salva o progresso.
4. **Verificação final:** as contagens no IndexedDB precisam ser iguais às do manifest (73 / 1.334 / ~35,6 mil). Só então a flag `bibleReady=true` é gravada, com a versão dos dados.
5. Em seguida, o app pede `navigator.storage.persist()` e mostra a tela **"Aplicativo pronto para uso offline!"**, com os dados disponíveis, o espaço usado (`storage.estimate()`), o status da instalação e o status do SW (`SwUpdate` / `navigator.serviceWorker.controller`).

O app **não** se considera pronto só porque a PWA foi instalada. A flag depende exclusivamente da verificação do IndexedDB.

**Atualização:** quando surgir um `manifest` com versão nova, a Bíblia é reimportada nas tabelas `books`, `chapters` e `verses`. Favoritos, histórico e anotações não são tocados.

### 3.4 Modelo IndexedDB (Dexie, `BibliaDiariaDB`)

Chave de versículo: `vid = order*1_000_000 + chapter*1_000 + verse` (número inteiro, ordenável e compacto).

| Tabela | Esquema Dexie | Conteúdo |
|---|---|---|
| `books` | `id, order, testament` | metadados + `chapterCount`, `verseCount` |
| `chapters` | `[bookId+chapter], bookId` | `verseNumbers[]` (suporta as lacunas de D3) |
| `verses` | `vid, [bookId+chapter]` | `bookId, chapter, verse, text` |
| `search_index` | `token` | `vids: number[]` (índice invertido; tokens normalizados sem acento) |
| `favorites` | `++id, [bookId+chapter+verseStart], bookId, createdAt` | `verseEnd`, `text` (cópia), `tags?` |
| `reading_history` | `++id, date, [bookId+chapter], readingType, timestamp` | `date` = `YYYY-MM-DD` local |
| `annotations` | `++id, [bookId+chapter+verseStart], bookId, updatedAt` | `content`, `createdAt` |
| `daily_readings` | `date` | referência sorteada do dia (fica gravada) |
| `settings` | `id` | `theme`, `fontSize`, `lineHeight`, `notificationEnabled`, `notificationTime`, `imagePreferences` |
| `meta` | `key` | `bibleReady`, `dataVersion`, livros importados, último ponto de leitura |

**Migrações:** `db.version(n).stores(...).upgrade(tx => …)`, com cada versão em `core/db/migrations.ts` e um teste dedicado. Os dados da Bíblia e os dados pessoais têm versionamento independente. LocalStorage guarda apenas o tema, para evitar flash na inicialização.

### 3.5 Busca offline

* Normalização: minúsculas, NFD sem diacríticos, apenas `[a-z0-9]`. Assim, "fe" encontra "fé".
* O índice invertido é montado no worker durante a instalação. Termos com várias palavras fazem a interseção das listas de versículos. Expressões entre aspas são conferidas depois no texto. Prefixo: busca por intervalo nos tokens (`where('token').startsWith`).
* **Parser de referências:** aceita "João 3:16", "Jo 3,16", "Salmos 23", "1 Coríntios 13:4-7" e "Sl 22" (Vulgata). "Salmos 23" mostra o Sl 22 com o aviso "numeração hebraica 23".
* Os resultados são paginados e o termo aparece destacado (pipe `highlight` que escapa o HTML).

### 3.6 Regras de negócio

* **Leitura do dia:** lista curada (≥ 365 referências conhecidas: Salmos, Evangelhos, Provérbios, Cartas…), validada no build contra os dados reais. O índice é `diasDesdeEpoch(dataLocal) % N`, o que dá um resultado determinístico. A escolha também fica gravada em `daily_readings`.
* **Sorteio** (`crypto.getRandomValues`): sorteia o livro, depois um capítulo válido e então um versículo entre os números que existem. Nos tipos trecho e passagem, a seleção é ajustada para **começar logo após um versículo que termina em `.`, `!` ou `?` e terminar num versículo com pontuação final**, para não cortar frases. Um buffer com as últimas 20 referências evita repetições seguidas.
* **Sequência de dias:** usa as datas locais distintas do histórico. Várias leituras no mesmo dia contam como um dia só.

### 3.7 Gerador de imagens

* **Canvas 2D** com tamanho real (1080×1920, 1080×1080 e 1200×630). A prévia usa a mesma função de renderização em escala reduzida, agrupada por `requestAnimationFrame`.
* **Ajuste de texto:** busca binária do tamanho da fonte com quebra de linha por palavra (`measureText`), entre um mínimo e um máximo por formato. Se o texto não couber nem no tamanho mínimo, o app sugere reduzir os versículos. **O texto nunca é truncado.**
* **Fundos:** 6 degradês, um minimalista e **cenas naturais procedurais** (nascer do sol nas montanhas, mar, céu estrelado, trigal, raios de luz), geradas no próprio canvas. Isso dispensa imagens de terceiros e problemas de licença. O usuário também pode usar uma foto própria (File API, local).
* Fontes OFL auto-hospedadas (`@fontsource`): Cormorant Garamond, EB Garamond, Lora, Playfair Display, Inter e Montserrat. Antes de desenhar, o app aguarda `document.fonts.load`.
* Elementos: cruz, ícone de Bíblia, molduras, vinheta, brilho e textura de ruído, todos desenhados como vetores. Exportação em `canvas.toBlob('image/png')`.

### 3.8 Compartilhamento

O fluxo é `navigator.canShare({ files })` → `navigator.share`. Se não houver suporte, o app oferece download (`<a download>`), copiar o texto (`navigator.clipboard`) e compartilhar o texto com a referência.

### 3.9 Notificações (limitações reais)

Sem backend não há Web Push. As alternativas, em ordem de confiabilidade:

1. **Arquivo `.ics` com evento diário recorrente e alarme.** É a opção mais confiável em Android, iOS e desktop, porque usa o calendário do sistema.
2. **Periodic Background Sync** (só Chromium, com a PWA instalada). O navegador decide o intervalo, então não há horário exato. O app usa um SW customizado (`sw.js` com `importScripts('ngsw-worker.js')`) que exibe a notificação se já passou do horário escolhido e a leitura do dia ainda não foi feita.
3. **Lembrete no app**, com `Notification` + timer enquanto o app está aberto, e um banner ao abrir.

No iOS, as PWAs só recebem notificações via push, então ali o lembrete agendado funciona apenas pelo `.ics`. A tela de configurações explica isso.

### 3.10 Estrutura Angular

```
src/app/
  core/
    data/        book-catalog.ts, daily-plan.ts, psalm-numbering.ts
    db/          app-db.ts (Dexie), migrations.ts
    models/      bible-book, bible-chapter, bible-verse, passage-ref, reading, favorite, annotation, user-settings
    services/    bible-data, bible-reader, random-passage, daily-reading, reading-history, favorites,
                 annotations, search, offline, storage, settings, image-generator, sharing,
                 notification, backup
    workers/     install.worker.ts (import + índice)
    utils/       reference-parser, text-normalize, passage-format, date-local
  features/      dashboard, daily-reading, random-reading, bible-navigation, bible-reader,
                 image-generator, favorites, reading-history, annotations, search, settings,
                 offline-setup, backup
  shared/        components (verse-list, passage-card, ref-badge, empty-state…), pipes (highlight, ref-format), directives
  layout/        main-layout, header, side-navigation (desktop), bottom-navigation (mobile)
tools/bible/     build-bible.ts, sanitize.ts, errata.json, validate.ts
public/          bible/v1/, icons/, manifest.webmanifest
e2e/             Playwright (mobile Pixel 7 + desktop Chrome; projeto "offline")
```

* Todas as features usam rotas *lazy* (`loadComponent`). Os componentes são standalone e `OnPush`.
* O estado fica em signals nos services. Os componentes apenas apresentam dados e encaminham ações.
* PrimeNG é usado onde agrega valor: Drawer, Dialog, ConfirmDialog, Toast, Select, Slider e ToggleSwitch. O preset é customizado com a paleta do app. O layout é feito com Tailwind.
* Os temas claro, escuro e sépia são implementados com CSS custom properties. A paleta é azul-marinho `#1B2A4A`, dourado `#C9A24B`, bege `#F5EFE3`, branco e cinza.

### 3.11 Testes

| Camada | Ferramenta | Cobertura principal |
|---|---|---|
| Dados (build) | Vitest em `tools/` | sanitização, errata, contagens, referências da leitura diária |
| Unitários | Vitest | parser de referências, normalização, sorteio (sem cortes nem repetições), sequência de dias, ajuste de texto da imagem, numeração dos Salmos |
| Integração | Vitest + `fake-indexeddb` | importação completa, consultas, favoritos, histórico, anotações, backup/restauração, migrações |
| E2E | Playwright no **build de produção** (necessário para o SW) | fluxos mobile/desktop; cenário offline com `context.setOffline(true)` → recarregar → ler, sortear, buscar, gerar imagem, favoritar, consultar histórico, anotar |

### 3.12 Publicação

O resultado é um build estático com HTTPS. O projeto inclui `netlify.toml`, `vercel.json`, `firebase.json` e exemplos para nginx e Apache, com fallback de SPA e `Cache-Control: no-cache` para `ngsw.json`, `index.html` e `manifest`.

## 4. Plano por gates

| Gate | Entregas | Critério de aprovação |
|---|---|---|
| **G2 Fundação** | `ng new` (Angular 22), Tailwind 4, PrimeNG, Lucide, layout responsivo (navegação inferior/lateral), rotas lazy, PWA (`ng add @angular/pwa`) + SW customizado, Dexie v1, settings/temas, git init | `ng build` sem erros; Vitest verde; Playwright smoke (mobile+desktop) verde; SW registrado no build de produção |
| **G3 Motor bíblico** | pipeline `tools/bible`, errata, manifest, Install Worker com progresso, tela de instalação offline, leitura de capítulo, navegação AT/NT → livro → capítulo → versículos | 73/1.334 importados e verificados; leitura de Gn 1 e Ap 22 offline; testes de integração verdes |
| **G4 Diária/Aleatória/Histórico** | leitura do dia, sorteio nos 4 modos, histórico, sequência, retomada | testes de determinismo e não-corte; E2E da retomada |
| **G5 Gerador de imagens** | editor com prévia, 4 formatos, fundos, fontes, elementos, PNG | testes de ajuste de texto; snapshot dos 4 formatos; funciona offline |
| **G6 Pessoal + busca** | compartilhar, copiar, favoritos, anotações, busca com índice | busca "fé", "Jo 3,16", "Salmos 23" corretas; CRUD testado |
| **G7 PWA/offline** | notificações (.ics + periodic sync + in-app), backup/restauração, auditoria de cache | os 13 passos do roteiro offline aprovados no Playwright |
| **G8 Finalização** | acessibilidade (axe), desempenho (Lighthouse), README, guias, relatório de validação offline | Lighthouse PWA/A11y ≥ 90; todos os testes verdes; build de produção |
