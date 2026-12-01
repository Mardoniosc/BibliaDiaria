# G4 — Leitura diária, sorteio e histórico: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

### Leitura do dia

* **Programação curada** em `src/app/core/data/daily-plan.ts`: 444 passagens conhecidas, distribuídas assim:
  * 98 dos Evangelhos e Atos;
  * 128 das Cartas e do Apocalipse;
  * 77 dos Salmos;
  * 47 dos livros sapienciais;
  * 49 dos Profetas;
  * 45 dos livros históricos.
* As passagens são intercaladas para variar o gênero de um dia para o outro. A lista dura pouco mais de um ano antes de se repetir.
* **Âncora em cada passagem:** cada entrada é `[referência, âncora]`, e a âncora é um trecho que precisa constar no texto daquela passagem. Isso impede que uma referência aponte para o texto errado, por exemplo pela diferença de numeração dos Salmos (Vulgata): "O Senhor me apascenta" é o Sl 22 nesta tradução.
* **Validação no build** (`tools/bible/daily-plan-check.ts`). O `npm run bible:build` falha se alguma entrada:
  * não existir na tradução;
  * não contiver a âncora;
  * cortar uma frase;
  * passar de 15 versículos;
  * estiver duplicada.
* **Determinismo:** o índice do dia é `dias desde 1970 % 444`. Além disso, a passagem fica gravada em `daily_readings` na primeira consulta do dia. Ela continua a mesma ao fechar e reabrir o app, e mesmo que a programação mude numa atualização.
* **Tela `/diaria`:** data, referência, texto completo e as ações "Ler no capítulo", "Copiar" e "Compartilhar". Mostra também o aviso "Leitura de hoje registrada no seu histórico".

### Sorteio (`/aleatorio`)

* **4 modos:** um versículo, pequeno trecho (2 a 5 versículos), passagem maior (6 a 15) e capítulo completo.
* **Sequência do sorteio:** livro, depois um capítulo válido, depois uma passagem escolhida **apenas entre as que não cortam frases** (`src/app/core/bible/passage-rules.ts`). A regra exige que:
  * a passagem comece no início de uma frase (o versículo anterior termina uma frase, e o primeiro começa com maiúscula);
  * termine no fim de uma frase;
  * não deixe aspas abertas, para não começar nem terminar no meio de uma fala.
* **Só versículos que existem:** a contagem usa os versículos reais. As lacunas de numeração não contam.
* **Sem repetições seguidas:** as últimas 20 referências sorteadas ficam gravadas e são evitadas.
* **Garantia de resultado:** se o sorteio direto não achar uma passagem adequada em 60 tentativas, o app percorre a Bíblia a partir de um ponto sorteado. Isso garante um resultado sempre que existir alguma passagem possível.
* **Passagem na URL** (`?modo=trecho&p=jo.3.16-18`): a passagem continua na tela ao recarregar ou voltar do leitor, e o link pode ser compartilhado.
* **Acessibilidade:** depois do sorteio, o foco vai para a referência sorteada, e o leitor de tela a anuncia.
* **Disponibilidade nos dados reais:**
  * pelo menos um versículo que é frase completa sozinho em 1.333 dos 1.334 capítulos;
  * pequeno trecho também em 1.333;
  * passagem maior em 1.319.

### Histórico, sequência e retomada (`/historico`)

* **Registro automático:** a leitura entra no histórico depois de **4 segundos** com a passagem aberta, para não registrar capítulos só folheados. Isso vale para a leitura do dia, o sorteio e o leitor.
* **Tipo da leitura:** no leitor, a origem vem pela URL (`?origem=diaria|aleatoria`). Sem origem, a leitura conta como "escolhida".
* **Campos gravados:** data local, horário, livro, capítulo, versículos e tipo. A mesma passagem lida de novo no mesmo dia só atualiza o horário.
* **Indicadores:**
  * dias seguidos (a sequência vale até ontem enquanto você ainda não leu hoje);
  * total de dias com leitura;
  * passagens lidas;
  * maior sequência.
* **Um dia conta uma vez:** várias leituras no mesmo dia contam como um único dia.
* **Lista em ordem cronológica** agrupada por dia ("Hoje", "Ontem", data por extenso), com horário e tipo. Cada item abre a passagem.
* **Retomada:** o atalho "Continuar leitura" aparece no histórico e no início.

### Painel inicial

* **Card da leitura do dia** com a referência e um trecho do texto, mais os botões "Ler passagem" e "Compartilhar".
* **Indicadores de constância** e uma mensagem de incentivo.
* **"Últimas leituras"** com as 3 mais recentes e o link para o histórico.
* Favoritos no painel ficam para o G6 (o aviso aparece na tela).

## Correção dos dados bíblicos

Ao montar a programação, encontrei três versículos que, na fonte, são **cópias de versículos vizinhos**. Fiz uma varredura de textos idênticos em toda a Bíblia: os demais casos são refrões ou textos paralelos legítimos. Os três foram corrigidos na errata, sem reconstruir texto:

| Local | Problema na fonte | Correção |
|---|---|---|
| Sl 132,1 | cópia exata do Sl 133,1 | cópia removida; nota informa o leitor de que o v. 1 está ausente |
| Is 9,16 | repete literalmente o v. 15 | cópia removida; nota informa o leitor |
| Jó 38,35 | repete literalmente o v. 34 | cópia removida |

* **Totais:** passam de 35.594 para **35.591 versículos**. Os dados ganham uma nova versão, `d3ce1728cc886255`.
* **Quem já tinha a versão anterior instalada** recebe a nova automaticamente, com favoritos, histórico e anotações preservados (mecanismo do G3).
* **Teste novo:** impede que cópias de versículos vizinhos voltem aos dados.

## Arquivos

Criados:

* `src/app/core/bible/passage-rules.ts`: regra de não cortar frases.
* `src/app/core/data/daily-plan.ts`: programação curada.
* `src/app/core/services/daily-reading.service.ts`, `random-passage.service.ts` e `reading-history.service.ts`.
* `src/app/core/utils/clock.ts` (`CLOCK` e `RANDOM_SOURCE`, substituíveis nos testes) e `compact-ref.ts`.
* `src/app/shared/components/passage-text.ts`, `passage-actions.ts` e `reading-stats.ts`.
* `tools/bible/daily-plan-check.ts`.
* Testes: `src/app/core/services/reading-services.spec.ts`, `src/app/features/reading-pages.spec.ts` e `e2e/reading.spec.ts`.

Alterados:

* Telas: início, `/diaria`, `/aleatorio` e `/historico`; o leitor (registro no histórico e `?origem=`).
* `meta.model.ts` (chave `recentRandom`), `date-local.ts`, `passage-format.ts` (`refToSlug`/`slugToRef`) e `icons.ts`.
* `errata.json`, `build-bible.ts` e `pipeline.spec.ts`.
* E2E: `bible.spec.ts`, `pwa.spec.ts`, `smoke.spec.ts` e `helpers.ts`.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados e programação diária (dados reais) | `npm run test:tools` | ✅ **31/31** |
| Unitários + integração | `npm run test:ci` | ✅ **75/75** |
| E2E (Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **43/43** (1 cenário roda só no desktop, por usar perfil persistente próprio) |

Cobertura nova:

* **Programação diária:**
  * as 444 entradas validadas contra o texto real (existência, âncora, frases completas);
  * determinismo (mesmo dia, mesma passagem; avança 1 por dia; ciclo completo);
  * a passagem gravada prevalece sobre a programação.
* **Sorteio:**
  * "não cortar frases" testado com um capítulo sintético que tem frases em vários versículos, falas entre aspas e lacuna de numeração;
  * os 4 modos, sem repetições, com as últimas 20 referências gravadas.
* **Histórico:**
  * dias consecutivos (inclusive na virada de mês e de ano);
  * um dia por data;
  * sequência mantida até ontem;
  * sem duplicar a mesma leitura;
  * tempo mínimo e cancelamento.
* **Telas (integração):**
  * `/diaria` registra no histórico;
  * `/aleatorio` mantém o modo e a passagem na URL;
  * histórico e painel mostram os indicadores;
  * o leitor registra a origem.
* **E2E:**
  * leitura do dia com data fixa (25/12/2026) igual à calculada pela programação e a mesma ao recarregar;
  * sorteio nos 4 modos conferindo a quantidade de versículos, a maiúscula inicial e a pontuação final;
  * histórico com 3 leituras, sequência 1 e retomada;
  * axe nas 4 telas, em mobile e desktop.
* **Roteiro offline ampliado:** instalar online → fechar o navegador → reabrir **sem internet** → ler → **leitura do dia** → **sortear passagem** → **consultar o histórico**.

## Problemas identificados e corrigidos

1. **Três versículos duplicados na fonte** (Sl 132,1, Is 9,16 e Jó 38,35), descritos acima.
2. **Regra de aspas na programação curada:** a regra de aspas equilibradas impedia passagens de discursos longos (o Sermão da Montanha abre aspas em Mt 5 e só fecha em Mt 7). Na programação curada, a regra das aspas foi desligada e a de frases completas continua valendo. No sorteio, as duas regras continuam.
3. **Falha nas esperas dos testes E2E (vinha do G2):** `page.waitForFunction` com função assíncrona não esperava de verdade, porque a Promise conta como verdadeira na hora. A espera "app shell em cache" podia passar antes do cache estar completo, o que explica uma falha intermitente do teste offline. Agora as esperas usam `expect.poll`.
4. **Limpeza do teste offline:** se o teste falhasse no meio, a limpeza do perfil temporário dava erro (EPERM no Windows) e escondia a falha original. Agora o navegador é fechado antes da limpeza, e um erro nela não mascara mais o resultado.
5. **Números dos indicadores:** na fonte de títulos, o "1" parecia um "I" romano. Os números passaram a usar a fonte de texto, com algarismos tabulares.

## Pendências e observações

* **Criar imagem e favoritar** a partir da leitura do dia e do sorteio: G5 (imagem) e G6 (favoritos).
* **Busca "Salmos 23" → Sl 22** (numeração hebraica para a da Vulgata): G6.
* **Tempo mínimo de 4 segundos** para registrar uma leitura: o valor é configurável (`READ_DWELL_MS`). Se preferir outro critério, por exemplo um botão "Marcar como lida", é uma mudança pequena.
* **Programação diária:** ao editar, incremente `DAILY_PLAN_VERSION`. O build confere cada entrada.

## Critério de aprovação do G5

* **Editor visual com prévia em tempo real**, que permita alterar fundo (6 degradês, minimalista e paisagens locais), fonte, tamanho, alinhamento e elementos decorativos.
* **4 formatos:** 1080×1920, 1080×1080, 1080×1920 (Status) e 1200×630.
* **Ajuste automático do texto:** quebra de linha e redução da fonte, sem ultrapassar a área segura. Testes unitários com passagens longas e curtas.
* **Exportação em PNG** de alta qualidade, gerada no navegador e funcionando offline. E2E confere as dimensões do PNG gerado em cada formato.
* **Botão "Criar imagem"** ligado à leitura do dia, ao sorteio e à seleção no leitor.
