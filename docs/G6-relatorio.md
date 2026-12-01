# G6 — Favoritos, anotações e busca offline: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

### Menu do versículo no leitor

* Ao tocar em um ou mais versículos, aparece uma barra com:
  * **Favoritar** (botão de alternância com `aria-pressed`);
  * **Adicionar anotação**;
  * **Copiar** e **Compartilhar**;
  * **Criar imagem**;
  * **Limpar seleção**.
* No celular, a referência fica numa linha e os botões na de baixo.
* **Marcação no texto:**
  * os versículos favoritos ganham um coração, e o nome acessível inclui "(favorito)";
  * cada anotação aparece logo após o último versículo do trecho, como um cartão com o texto e o botão "Editar". O cartão fica fora do elemento do versículo, para não aninhar controles interativos.

### Favoritos (`/favoritos`)

* **Onde favoritar:** versículos, intervalos e capítulos inteiros, a partir do leitor, da leitura do dia e do sorteio (botão "Favoritar"/"Favoritado"). Favoritar de novo a mesma passagem não cria duplicata.
* **Texto guardado junto:** o favorito guarda o texto da passagem, o que deixa a lista e a pesquisa instantâneas.
* **A lista** mostra os mais recentes primeiro e permite:
  * pesquisar sem acentos, por palavra ou referência (`?q=`);
  * abrir no leitor;
  * criar imagem;
  * compartilhar;
  * remover, com **"Desfazer"** disponível por 8 segundos.
* **Painel inicial:** as 3 passagens favoritas mais recentes aparecem no início.

### Anotações (`/anotacoes`)

* **Editor:** é um diálogo acessível (Angular CDK) com o foco preso nele. Esc fecha o diálogo e devolve o foco ao botão de origem. O editor tem rótulo, contador de caracteres (até 5.000) e as datas de criação e de atualização.
* **Criar, editar e excluir.** A exclusão pede confirmação num `alertdialog`, com o foco inicial em "Cancelar".
* **Dados limpos:** espaços em branco e quebras de linha são normalizados, e o app não aceita anotação vazia.
* **A lista** mostra as anotações mais recentes primeiro, com pesquisa sem acentos, edição e exclusão.

### Busca offline (`/busca`)

* **Índice invertido** (termo → versículos) com 30 mil termos. As listas são guardadas como `Uint32Array`, cerca de 2 MB no IndexedDB.
* **Construção em segundo plano:** o índice é construído num **Web Worker** logo depois da instalação, sem travar a tela, e é refeito quando os dados mudam de versão. Um índice interrompido nunca conta como pronto.
* **A tela "pronto para uso offline"** passou a exigir também o índice de busca (novo item "Busca offline").
* **Formas de buscar:**
  * **palavras:** todas precisam aparecer no versículo; acentos e maiúsculas não importam;
  * **palavra incompleta:** a última palavra vale como início ("esper" encontra esperança);
  * **expressão exata entre aspas:** `"luz do mundo"` traz Mt 5,14, Jo 8,12 e Jo 9,5;
  * **filtro** por Antigo ou Novo Testamento;
  * **paginação** de 30 em 30.
* **Destaque:** os termos encontrados são marcados com `<mark>` sobre o texto original. O texto nunca é reescrito.
* **Referências:** a busca entende "João 3:16", "jo 3,16-18", "Jo 3.16", "1 Cor 13", "1cor13:4", "I Coríntios 13", "efes 2:8-9" e "Gênesis". "Jó" com acento vai para o livro de Jó, e "jo" para João.
  * O resultado mostra o primeiro versículo, para a pessoa reconhecer o texto.
  * Um versículo que não existe nesta tradução gera um aviso, com link para o capítulo.
* **"Salmos 23":** aparecem o Salmo 23 desta tradução (numeração da Vulgata) **e o Salmo 22**, com a nota "Corresponde ao Salmo 23 na numeração hebraica, usada em muitas Bíblias" e a prévia "O Senhor me apascenta…".
* **Palavras muito comuns:** cerca de 25 palavras, como "de", "que" e "os", não entram no índice. Uma busca só com elas mostra uma orientação; dentro de uma expressão entre aspas, elas continuam valendo.

## Arquivos

Criados:

* `src/app/core/search/text-search.ts`, `reference-parser.ts` e `search-index-builder.ts` (puros, sem Angular).
* `src/app/core/workers/search-index.worker.ts` e `search-index.messages.ts`.
* `src/app/core/services/search.service.ts`, `favorites.service.ts` e `annotations.service.ts`.
* `src/app/shared/dialogs/`: `dialogs.service.ts`, `confirm-dialog.ts` e `annotation-dialog.ts`.
* Telas: `features/favorites`, `features/annotations` e `features/search`.
* Testes: `src/app/core/search/search.spec.ts`, `src/app/core/services/personal-services.spec.ts` e `e2e/personal.spec.ts`.

Alterados:

* `bible-reader-page.ts`: menu, marcadores e anotações.
* `passage-actions.ts`: Favoritar.
* `dashboard-page.ts`: favoritos no painel.
* `offline-setup-page.ts`: verificação da busca.
* `app.ts`: o índice é iniciado sob demanda, fora do pacote inicial.
* `meta.model.ts` e `bible-verse.model.ts`.
* `styles.css`: CSS do CDK Overlay.
* `e2e/bible.spec.ts`: roteiro offline completo.

Não houve mudança de esquema do IndexedDB: as tabelas e os índices já estavam previstos na versão 1.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados e programação diária | `npm run test:tools` | ✅ **31/31** |
| Unitários + integração | `npm run test:ci` | ✅ **139/139** |
| E2E (Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **61/61** (1 cenário roda só no desktop, por usar perfil persistente próprio) |

Cobertura nova:

* **Busca (unidade):**
  * normalização e termos;
  * prefixo da última palavra e expressão entre aspas;
  * interseção e união;
  * destaque que preserva o texto original;
  * **14 formatos de referência**, e 7 textos comuns que não podem ser confundidos com referências;
  * a **tabela de conversão dos Salmos** (hebraico → Vulgata), inclusive 116 → 114 e 115, e 147 → 146 e 147.
* **Serviços (integração com IndexedDB):**
  * favoritos de versículo, intervalo e capítulo, sem duplicar, com desfazer e pesquisa;
  * anotações com criação, edição (data atualizada), validação, pesquisa e exclusão;
  * índice compacto, sem palavras comuns e detectado como desatualizado quando os dados mudam;
  * buscas com todas as palavras, prefixo, expressão, testamento e paginação;
  * referências, inclusive Salmos 23 → 22 e versículo inexistente.
* **E2E com os dados reais:**
  * **"amor" entre aspas → 163 versículos**, com paginação (30 → 60);
  * **"fé" → 313**, e o filtro do Novo Testamento reduz o resultado;
  * "esperança";
  * a expressão "luz do mundo" → 3 versículos (Mt 5,14 e Jo 8,12 conferidos);
  * **"João 3:16"** abre o leitor no v. 16;
  * **"Salmos 23"** mostra o Sl 22 com a nota e "O Senhor me apascenta";
  * favoritar no leitor (coração no versículo e nome acessível), no sorteio e na lista (pesquisar, remover, desfazer, criar imagem), e os favoritos no painel;
  * anotar no leitor (foco, Esc devolvendo o foco, cartão após o v. 17), editar pelo cartão, excluir com confirmação (Cancelar focado);
  * axe nas telas e no diálogo aberto.
* **Roteiro offline** (instalar, fechar o navegador, reabrir **sem internet**): agora cobre **todos os 13 passos do roteiro obrigatório**, incluindo ler, sortear, **buscar**, criar imagem, **favoritar**, consultar o histórico e **anotar**.

## Problemas identificados e corrigidos

1. **"Jó" virava "jo" (João)** ao remover os acentos. Agora o acento decide qual livro é.
2. **Controles aninhados no leitor:** um botão de anotação dentro do versículo (que já é um botão) violaria a acessibilidade. As anotações passaram a ser cartões logo após o versículo.
3. **O campo de busca voltava ao valor da URL** durante a digitação, porque o `effect` acompanhava o próprio campo. Corrigido com `untracked`, e a lista de "mostrar mais" agora é zerada quando o filtro muda.
4. **Ruído na busca por referência:** buscar "Salmos 23" mostrava também "Nenhum versículo encontrado". A seção de versículos fica oculta nesse caso.
5. **Índice no pacote inicial:** o serviço de busca seria incluído no pacote inicial. Agora é carregado sob demanda depois da inicialização, e o índice roda num worker próprio (30 KB transferidos).
6. **Falha intermitente no teste offline:** com a máquina sobrecarregada (testes e capturas de tela rodando juntos), a espera de 30 s pela ativação do Service Worker podia estourar. O limite passou a 60 s, e o cenário passou 3 vezes seguidas isolado e também na suíte completa.

## Pendências e observações

* **Bundle inicial:** 479 KB (127 KB transferidos), contra 471 KB antes, por causa do CDK Overlay/Dialog e do CSS.
* **Favoritos e anotações guardam o intervalo de versículos.** Se uma correção futura dos dados mudar o texto de um versículo favoritado, o favorito continua exibindo o texto salvo na hora em que foi favoritado. O leitor sempre mostra o texto atual.
* **Busca sem radicalização:** "amar" não encontra "amou". Para formas diferentes, use o início da palavra ("am" não basta; "amo" encontra amor, amou e amoroso).
* **G7:** notificações diárias, backup e restauração, e auditoria final do Service Worker e do cache.

## Critério de aprovação do G7

* **Lembrete diário** com ativar/desativar e horário configurável, usando as alternativas mais confiáveis da PWA:
  * lembrete no app, enquanto ele está aberto;
  * Periodic Background Sync, quando disponível;
  * arquivo de calendário (.ics) como alternativa.

  As limitações de cada sistema (iOS, desktop) ficam explicadas na tela, sem prometer horário exato.
* **Backup:** exportar favoritos, histórico, anotações, configurações e leituras do dia em JSON, sem incluir a Bíblia.
* **Restauração:**
  * valida o arquivo (formato, versão, limites e tipos);
  * mostra um resumo do que será importado;
  * pede confirmação antes de sobrescrever, com a opção de mesclar ou substituir.

  Testes de ida e volta e de arquivos inválidos ou maliciosos.
* **Auditoria do PWA:**
  * atualização do app ("Atualizar app") testada;
  * conferência do Cache Storage e do IndexedDB;
  * instalação (manifest e ícones);
  * roteiro offline completo passando em mobile e desktop.
