# G3 — Motor bíblico: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

### Pipeline de dados (`tools/bible/`)

* A fonte foi copiada para `data-source/biblia-db/`, fixada no commit `c5feeff`. Antes de processar, o SHA-256 dos arquivos é conferido. O `.gitattributes` impede que o Git converta as quebras de linha desses arquivos.
* Catálogo canônico dos 73 livros em `src/app/core/data/book-catalog.ts`, compartilhado entre o app e o Node. Ele tem ids estáveis, nomes de exibição, abreviações, grupos e aliases para a busca. O mapeamento é feito **pelo nome**, nunca pela posição na lista.
* **Sanitização** (8 regras, cada uma contabilizada):
  * 1.722 marcadores `(ver nota)` removidos;
  * 380 casos de espaço antes de pontuação;
  * 87 erros de OCR em "-Ihe";
  * 15 chamadas de nota de rodapé;
  * 13 hífens invisíveis;
  * 12 sublinhados de marcação;
  * 11 crases/acentos digitados como apóstrofo.
* **Errata versionada** (`errata.json`, 42 operações). Cada operação precisa encontrar o alvo exatamente como descrito, senão o build falha. Correções:
  * 9 duplicatas removidas;
  * 4 versículos que estavam divididos em dois registros foram unidos;
  * 18 remoções em Esdras 6: os trechos de Esd 4 inseridos por erro e uma cópia repetida;
  * 2 notas de rodapé que estavam no lugar de versículos;
  * 1 renumeração justificada (Ct 7, 14 → 13);
  * 10 marcações e erros de OCR pontuais;
  * 1 nota informando o leitor da lacuna em Esd 6.
* **Nenhum texto foi inventado.** Os versículos ausentes em Esd 6,9–13 continuam ausentes, e o leitor vê uma nota explicando isso.
* **Saída:** `public/bible/v1/manifest.json` e 73 arquivos `books/<id>.<hash>.json`. O hash no nome permite cache imutável. Totais: 4,6 MB, 1.334 capítulos, 35.594 versículos.
* `docs/relatorio-dados.md` é gerado automaticamente e é determinístico. Ele lista as regras com exemplos, toda a errata e os 108 capítulos com lacunas na numeração.
* Os scripts `npm run bible:build` rodam sozinhos antes de `build` e `start`. Os arquivos gerados ficam fora do git.

### Instalação offline

* `bible-importer.ts` não depende do Angular e roda em **Web Worker** (chunk próprio de 34 KB transferidos). Ele:
  * valida o manifesto (inclusive caminhos de arquivo suspeitos);
  * baixa cada livro e confere o SHA-256;
  * valida a estrutura;
  * grava cada livro em sua própria transação;
  * **retoma de onde parou** se for interrompido;
  * na atualização para uma nova versão dos dados, preserva favoritos, histórico e anotações.
* `bibleReady` só é gravado **depois de verificar** no IndexedDB as contagens totais e as de cada livro.
* `BibleInstallService` inicia a instalação ao abrir o app e expõe status, progresso (em bytes) e erros com mensagens claras em português. Ao concluir, pede armazenamento persistente. Se o Web Worker não estiver disponível, a instalação roda na thread principal.
* A tela **"Aplicativo pronto para uso offline!"** (`/offline`) só aparece quando dois requisitos estão cumpridos: a Bíblia verificada **e** todos os arquivos do app shell no Cache Storage. Ela mostra os dados disponíveis, o espaço usado, o status da instalação e o status do Service Worker.
* Durante a instalação, aparece uma faixa de progresso em todas as telas.

### Navegação e leitura

* `/biblia`: abas Antigo/Novo Testamento, busca rápida de livros (com e sem acentos, por abreviação) e livros agrupados. Também mostra o atalho **Continuar leitura**.
* `/biblia/:livro`: grade de capítulos, com a opção "Ler capítulo" ou "Escolher versículos".
* `/biblia/:livro/:cap/versiculos`: escolha do versículo inicial e, opcionalmente, do final, usando apenas os números que existem na tradução.
* `/biblia/:livro/:cap?v=16-18`: leitor com:
  * versículos numerados e o intervalo pedido em destaque;
  * ajuste de fonte direto na tela;
  * capítulo anterior e próximo, atravessando livros (Gn 50 → Êx 1, Est 16 → 1Mc 1);
  * seleção de versículos com **Copiar** e **Compartilhar** (texto com referência e tradução);
  * **retomada da posição de leitura** (o versículo visível é salvo com `IntersectionObserver`).
* Os capítulos são carregados sob demanda do IndexedDB. A Bíblia inteira nunca fica na memória.

## Decisão técnica: ícones

O `@lucide/angular` gera um componente Angular por ícone, cerca de 3 KB cada, e o esbuild colocava todos no bundle inicial, que chegou a 561 KB e estourou o orçamento. A solução foi trocar pelo pacote **`lucide`**, que contém só os dados SVG (cerca de 300 B por ícone), junto com um componente próprio `<app-icon name="…">`. O bundle inicial caiu para **457 KB** (122 KB transferidos). Continua sendo Lucide Icons.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados (dados reais) | `npm run test:tools` | ✅ **28/28** |
| Unitários + integração | `npm run test:ci` | ✅ **55/55** |
| E2E (Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **35/35** (1 cenário roda só no desktop, por usar perfil persistente próprio) |

Cobertura principal:

* **Pipeline:**
  * cânon completo e contagens;
  * textos conferidos (Gn 1,1, Jo 3,16, Sl 22,1, Ap 22,21);
  * ordem de Macabeus;
  * lacunas preservadas;
  * Esdras 6 e a errata;
  * nenhum marcador residual;
  * idempotência da sanitização.
* **Importador:**
  * instalação completa;
  * idempotência;
  * **retomada após falha de rede**;
  * **rejeição de arquivo corrompido**;
  * **atualização de versão preservando dados pessoais**;
  * validação do manifesto (5 casos maliciosos ou inválidos).
* **Serviços:**
  * instalação ao iniciar;
  * erro sem internet seguido de nova tentativa bem-sucedida;
  * pronto offline quando já instalado;
  * concorrência;
  * leitura de capítulos com lacunas e notas;
  * vizinhos entre livros;
  * posição de leitura.
* **E2E:**
  * instalação real dos 73 livros;
  * navegação AT → Gênesis → 1 → próximo;
  * livros atravessados;
  * NT → João 3 → versículos 16–18;
  * busca de livros;
  * copiar com referência (área de transferência);
  * retomada da leitura;
  * nota de Esdras 6;
  * axe em 5 telas, em mobile e desktop;
  * **roteiro obrigatório: instalar online → fechar o navegador → reabrir sem internet → ler Ap 22, escolher Jo 3,16 e confirmar "pronto para uso offline"**.

## Problemas identificados e corrigidos

1. A ordem de `listalivros.json` difere da de `biblia.json`. O pipeline mapeia pelo nome e confere as contagens nas duas fontes.
2. Em Ct 7, uma nota ocupava o lugar do v. 13 e empurrava o texto para o v. 14. A nota foi removida e o texto renumerado para 13, com a justificativa registrada na errata.
3. A regra de chamada de nota estava contando espaços no fim do texto (404 em vez de 15). Corrigida, e coberta por teste com a contagem exata.
4. O bundle inicial estourou o orçamento por causa dos ícones. Resolvido com a troca descrita acima.
5. O cabeçalho do app não ficava fixo ao rolar, porque o `sticky` estava dentro do elemento host. Corrigido.
6. A posição de leitura não era salva quando o leitor rolava logo ao abrir o capítulo. Agora o versículo visível é gravado assim que o rastreamento começa.

## Pendências e observações

* **Tamanho:** o download dos dados é de 4,6 MB sem compressão. Servidores com gzip/brotli reduzem para cerca de 1,5 MB, e a configuração aparece nos guias de publicação do G8.
* **Armazenamento:** o navegador decide se concede o modo persistente (o Playwright em modo headless nega). Sem ele, a tela informa que os dados podem ser apagados em falta de espaço e que serão baixados de novo.
* **Numeração:** 108 capítulos têm lacunas herdadas da tradução, e os Salmos seguem a Vulgata. A busca por numeração hebraica ("Salmos 23" → Sl 22) chega no G6.
* **Planejado para gates seguintes:** favoritar, anotar e criar imagem no menu do versículo (G5/G6) e registro no histórico de leitura (G4).

## Critério de aprovação do G4

* A leitura do dia é determinística, a partir de uma lista curada de referências validada no build contra os dados. A passagem do dia fica gravada em `daily_readings`.
* O sorteio funciona nos 4 modos (versículo, trecho de 2–5, passagem de 6–15, capítulo), sem versículos inexistentes, sem cortar frases e sem repetir em sequência.
* O histórico registra data, hora, referência e tipo. A sequência de dias conta apenas dias distintos.
* Retomada da última leitura, com testes unitários de determinismo e de "não cortar frases" e E2E offline.
