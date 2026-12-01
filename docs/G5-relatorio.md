# G5 — Gerador de imagens: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

### Editor (`/imagem?p=jo.3.16-18`)

* **Prévia em tempo real:** um canvas redesenha a imagem no quadro seguinte a cada mudança. Sem passagem na URL, o editor usa a leitura do dia.
* **Formatos:**
  * Instagram Stories: 1080 × 1920;
  * Instagram Feed: 1080 × 1080;
  * Status do WhatsApp: 1080 × 1920;
  * Paisagem: 1200 × 630.

  Stories e Status reservam faixas no topo e na base, onde as próprias redes desenham seus controles.
* **11 fundos, todos desenhados no próprio navegador**, sem imagens de terceiros e sem download:
  * degradês azul, roxo, dourado, verde, vermelho e escuro;
  * minimalista;
  * paisagens procedurais: montanhas ao amanhecer, mar ao entardecer, campo de trigo e céu estrelado. Elas usam aleatoriedade com semente fixa, então a mesma imagem sempre sai igual.
* **6 fontes**, todas auto-hospedadas e disponíveis offline:
  * elegantes: Cormorant e Playfair itálico;
  * clássicas: Garamond e Lora itálico;
  * modernas: Montserrat e Inter.
* **Ajustes do texto:**
  * tamanho (pequeno, médio ou grande);
  * alinhamento (esquerda, centro ou direita);
  * cor (automática ou cinco opções). Um aviso aparece se o contraste com o fundo ficar baixo.
* **Elementos visuais:**
  * símbolo no topo (cruz, Bíblia aberta ou nenhum);
  * ornamento separador;
  * moldura;
  * efeito de luz;
  * textura suave.
* **Informações na imagem:**
  * texto e referência, sempre;
  * tradução, nome do app e data, opcionais;
  * assinatura personalizada de até 40 caracteres.
* **Ações:** "Gerar imagem", que mostra a miniatura, o tamanho e o peso do arquivo; "Baixar imagem"; "Compartilhar imagem"; e "Voltar à leitura", que volta ao leitor, à leitura do dia ou ao sorteio, conforme a origem.
* **As escolhas ficam salvas** (`settings.imagePreferences`), com validação de cada valor. As configurações gravadas antes do G5 continuam válidas e recebem os valores padrão das novas opções.

### Ajuste automático do texto (`core/image/text-layout.ts`)

* **Quebra por palavras:** nunca corta uma palavra no meio e evita deixar uma palavra sozinha na última linha.
* **Tamanho da fonte:** uma busca binária encontra o maior tamanho que cabe por inteiro na área disponível. O teste compara o resultado com uma busca exaustiva.
* **Medição eficiente:** cada palavra é medida uma vez, em 100 px, e o valor é reaproveitado.
* **Passagem que não cabe nem no tamanho mínimo:** o texto é recortado na prévia, nunca ultrapassa a área. A tela também avisa, oferece o link "Escolher versículos" e bloqueia a exportação. **Nunca se exporta texto cortado.**
* **Aspas:** o texto vai entre aspas “ ” apenas quando não tem aspas próprias. Assim, falas como `disse: "Eu sou…"` não ficam com aspas duplicadas, e o texto da tradução nunca é alterado.

### Geração, download e compartilhamento (`ImageGeneratorService`)

* **PNG na resolução final**, gerado com Canvas 2D. As fontes são carregadas antes do desenho (`document.fonts.load`).
* **Nome do arquivo** sem acentos: `biblia-diaria-joao-3-16-18.png`.
* **Compartilhamento:** o app envia o **arquivo PNG** pela Web Share API quando o navegador aceita arquivos (Android, iOS, Chrome/Edge). Sem essa API, **baixa a imagem** e avisa. Se o usuário cancelar o compartilhamento, nada é baixado.

### Pontos de entrada

O botão "Criar imagem" aparece em quatro lugares:

* no card da leitura do dia, no início;
* na tela `/diaria`;
* no resultado do sorteio;
* na barra de seleção do leitor, onde gera a imagem com os versículos selecionados.

## Arquivos

Criados:

* `src/app/core/image/image-templates.ts`: formatos, fundos, fontes, cores e contraste WCAG.
* `src/app/core/image/text-layout.ts`: quebra de linhas e ajuste do tamanho.
* `src/app/core/image/image-renderer.ts`: layout puro e desenho.
* `src/app/core/services/image-generator.service.ts`.
* `src/app/features/image-generator/image-editor-controls.ts` e `image-generator-page.ts`.
* Testes: `src/app/core/image/image.spec.ts`, `src/app/features/image-generator/image-generator.spec.ts` e `e2e/image.spec.ts`.

Alterados:

* `user-settings.model.ts`: novas preferências e validação.
* `styles.css`: fonte Playfair itálica.
* `icons.ts`.
* `passage-actions.ts`, `dashboard-page.ts` e `bible-reader-page.ts`: botão "Criar imagem".
* `e2e/helpers.ts`, `e2e/bible.spec.ts` (roteiro offline) e os testes de configurações e modelos.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados e programação diária | `npm run test:tools` | ✅ **31/31** |
| Unitários + integração | `npm run test:ci` | ✅ **103/103** |
| E2E (Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **55/55** (1 cenário roda só no desktop, por usar perfil persistente próprio) |

Cobertura nova:

* **Ajuste do texto:**
  * nenhuma palavra cortada, e nenhuma linha passa da largura;
  * escolhe o maior tamanho que cabe (igual à busca exaustiva);
  * detecta quando não cabe;
  * nenhuma palavra sozinha na última linha.
* **Layout (144 combinações** de 4 formatos × 6 fontes × 3 alinhamentos × texto curto/médio, com moldura, data e assinatura):
  * todo texto dentro da área segura;
  * o versículo termina antes da referência, que termina antes do rodapé;
  * o símbolo fica acima do texto;
  * textos curtos saem maiores, e o tamanho "Grande" nunca reduz a fonte.
* **Desenho:**
  * todos os 11 fundos × 3 símbolos desenham sem erros, com `save`/`restore` equilibrados;
  * o desenho é determinístico;
  * aplica o recorte quando o texto não cabe.
* **Cores:** a cor automática do texto tem **contraste AA (≥ 4,5:1)** em todos os fundos, considerando o véu escuro das paisagens.
* **Serviço:**
  * conteúdo com o texto exato;
  * nome de arquivo;
  * compartilhamento de arquivo, download quando não há suporte, e cancelamento pelo usuário.
* **Tela:**
  * passagem pela URL;
  * leitura do dia quando não há passagem;
  * "Voltar" de acordo com a origem;
  * preferências gravadas (a assinatura não perde o espaço final enquanto se digita);
  * erro claro sem Canvas.
* **E2E:**
  * **PNG baixado com as dimensões exatas dos 4 formatos**, conferidas no cabeçalho do arquivo. As imagens ficam anexadas ao relatório do Playwright;
  * prévia não vazia em todos os fundos;
  * todas as fontes e elementos;
  * aviso de passagem longa (Sl 118) com exportação bloqueada;
  * compartilhar sem suporte → download;
  * preferências lembradas após recarregar;
  * entrada pelo card do dia e pela seleção no leitor;
  * axe sem violações graves.
* **Roteiro offline:** depois de fechar e reabrir o navegador sem internet, o app **cria e baixa a imagem** (1080 × 1920).

## Problemas identificados e corrigidos

1. **Aspas misturadas:** passagens com falas ganhavam `leve."”`. Agora as aspas externas só entram quando o texto não tem aspas próprias.
2. **Estrelas sobre o texto:** no céu estrelado, as estrelas atrás do texto pareciam pontuação. Na faixa do texto, elas agora são raras e fracas.
3. **Campo de trigo:** as hastes pareciam chuva. Agora têm espigas, curvatura e profundidade.
4. **Efeito de luz:** deixava o topo dos fundos escuros acinzentado. Ficou mais suave.
5. **Mar ao entardecer:** o sol ficava atrás da referência. O horizonte desceu e os reflexos ficaram mais suaves.
6. **Controles no desktop:** "Tamanho do texto" sobrepunha "Alinhamento". Os grupos agora quebram linha.
7. **Prévia no celular:** ocupava a tela toda. Foi limitada a 45% da altura, para manter os controles por perto.
8. **Teste do alinhamento:** o rádio é visualmente oculto (o usuário clica no ícone), então o teste passou a clicar no rótulo, como faria um usuário.

## Pendências e observações

* **Bundle inicial:** passou de 461 para 471 KB (125 KB transferidos), porque a validação das preferências usa as listas de fundos e fontes. O editor fica num chunk separado de 9 KB transferidos.
* **Atribuição na imagem:** "Bíblia Católica · trad. Pe. Matos Soares" aparece por padrão e pode ser desligada. Mantê-la ligada é a recomendação, por causa da questão de direitos autorais descrita no G1.
* **Compartilhamento no desktop:** o Firefox não compartilha arquivos, então a imagem é baixada. No Safari do iOS, o compartilhamento de arquivos exige um gesto do usuário, e é assim que o botão funciona.
* **Previsto para o G6:** favoritos (inclusive "criar imagem a partir dos favoritos"), anotações e busca.

## Critério de aprovação do G6

* **Favoritos:** favoritar versículos e intervalos a partir do leitor, da leitura do dia e do sorteio. Remover, consultar, pesquisar, criar imagem e compartilhar a partir da lista. Tudo persistido no IndexedDB, e as passagens favoritas aparecem no painel.
* **Anotações:** criar, editar e excluir anotações ligadas a uma referência, com data de criação e de atualização. A exclusão pede confirmação.
* **Menu contextual do versículo no leitor:** favoritar, copiar, compartilhar, criar imagem e adicionar anotação.
* **Busca offline:** índice construído sem travar a tela (Web Worker). Busca por palavras e expressões, com destaque dos termos e resultados com referência e trecho. Também aceita referências ("João 3:16", "Jo 3,16") e numeração hebraica dos Salmos ("Salmos 23" → Sl 22, com aviso).
* **Testes:** CRUD de favoritos e anotações; buscas por "amor", "fé", "esperança", "João 3:16" e "Salmos 23" com os resultados corretos; E2E offline.
