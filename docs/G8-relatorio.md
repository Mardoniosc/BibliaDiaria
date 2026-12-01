# G8 — Finalização: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi feito

### Acessibilidade

* **Revisão automatizada (axe, WCAG 2.1 A/AA):** cobre **16 telas × 3 temas** (claro, escuro e sépia) × celular e desktop, num total de **96 análises**, com dados reais e listas preenchidas. O resultado é de **zero violações sérias ou críticas**, contraste incluído.
* **Teclado:**
  * o "Pular para o conteúdo" é o primeiro foco e leva ao conteúdo;
  * os versículos são operáveis com Enter e Espaço;
  * a seleção e o favorito também funcionam pelo teclado;
  * os grupos de rádio respondem às setas;
  * a busca não perde o foco durante a digitação;
  * o indicador de foco é visível (contorno de 2 px).
* **Foco ao trocar de tela:** ao mudar de página, o foco vai para o conteúdo principal, e os leitores de tela anunciam a nova página. Mudanças só nos parâmetros da URL (busca, sorteio) não movem o foco.
* **Diálogos (G6):** foco preso no diálogo, Esc fecha, o foco volta ao botão de origem, e há `alertdialog` para as confirmações.

### Desempenho

Medido por `npm run e2e:perf`, no build de produção, com compressão e rodando sozinho. No perfil de celular, a CPU fica **4× mais lenta**, para aproximar um Android intermediário.

| Medida | Desktop | Celular (CPU 4×) |
|---|---|---|
| FCP / LCP (primeiro acesso) | 728 ms / 728 ms | 1.068 ms / 1.068 ms |
| JavaScript transferido no primeiro acesso | 133 KB | 133 KB |
| CSS transferido | 9 KB | 9 KB |
| Instalação completa (Bíblia + índice de busca, em Web Workers) | 3,0 s | 3,6 s |
| Tarefas longas na thread principal durante a instalação | **nenhuma** | uma de 121 ms |
| Busca "senhor" (milhares de resultados) | 137 ms, sem tarefas longas | 548 ms |
| Abrir o Salmo 118 (176 versículos) no leitor | 117 ms, sem tarefas longas | 332 ms |

* O **pacote inicial** tem 482 KB, ou 127 KB transferidos, dentro do orçamento de 500 KB. Todas as telas são *lazy*.
* Os **dois processamentos pesados** (instalação dos dados e construção do índice de busca) rodam em **Web Workers**.
* O **Lighthouse** não faz parte das dependências do projeto. O guia de publicação traz os comandos para rodá-lo; a auditoria acima mede as mesmas métricas centrais diretamente no navegador.

### Publicação

* **`deploy/`** traz arquivos prontos para Netlify, Vercel, GitHub Pages (workflow com testes e base href), Nginx e Apache. Todos incluem:
  * fallback de SPA;
  * compressão;
  * os dois grupos de cache (`no-cache` para os arquivos sem hash, `immutable` para os com hash);
  * cabeçalhos de segurança.
* **[Guia de build e publicação](guia-publicacao.md):**
  * aviso de direitos autorais em destaque;
  * tamanhos (os dados caem de 4,6 MB para ~1,6 MB com compressão);
  * publicação em subpasta;
  * checklist pós-publicação;
  * como publicar atualizações.
* **Servidor local** (`npm run serve:dist`): agora comprime em brotli/gzip e não deixa em cache o `bible/v1/manifest.json`, exatamente como o guia recomenda.

### Documentação

* **[README](../README.md):** funcionalidades, tecnologias, comandos, estrutura, índice da documentação, texto bíblico e privacidade.
* **[Guia de instalação](guia-instalacao.md):** para quem vai usar o app, em Android, iOS e desktop, com lembrete, dados e backup.
* **[Relatório de validação offline](relatorio-validacao-offline.md):** os 13 passos do roteiro obrigatório, com o teste que executa cada um.

## Problemas identificados e corrigidos

1. **Falha numa subpasta, como no GitHub Pages:** o app **nunca chegava a "pronto para uso offline"**. A conferência do cache juntava o base href duas vezes (`/biblia-diaria/biblia-diaria/main.js`), porque as URLs do `ngsw.json` já incluem o prefixo. A conferência foi corrigida e ganhou teste unitário. A publicação em subpasta foi validada de ponta a ponta:
   * escopo do Service Worker;
   * links;
   * leitura;
   * busca sem rede;
   * geração de imagem.
2. **Manifesto dos dados com cache de 1 ano:** o servidor local servia `bible/v1/manifest.json` assim, e uma CDN poderia esconder uma atualização dos dados. O arquivo passou a `no-cache`, regra que também entrou no guia e nos arquivos de `deploy/`.
3. **Testes de desempenho distorcidos:** o servidor de testes não comprimia nada (434 KB de JS medidos contra 133 KB reais), e as medidas feitas em paralelo com outros testes eram instáveis. O servidor agora comprime como produção, e a auditoria roda sozinha (`npm run e2e:perf`).
4. **Foco perdido ao trocar de tela:** usuários de teclado e de leitor de tela continuavam no link clicado. Agora o foco vai para o conteúdo principal.
5. **Código morto:** o componente de aviso "Em desenvolvimento" (`GatePending`) ficou sem uso e foi removido.
6. **Falha intermitente no roteiro offline sob carga:** na primeira rodada completa, o cenário obrigatório falhou uma vez, e falhou de novo numa repetição em paralelo. Um elemento não apareceu dentro do limite padrão de 5 s ao reabrir o navegador sem rede enquanto vários testes instalavam a Bíblia ao mesmo tempo. Isolado, ele passa sempre. A espera padrão das verificações subiu para 10 s. Depois disso, o cenário passou 11 vezes seguidas: 3 + 5 repetições e 3 suítes completas.
7. **Base href no Git Bash:** o Git Bash do Windows converte `--base-href /x/` num caminho do Windows. O guia de publicação documenta `MSYS_NO_PATHCONV=1`.

## Testes executados (rodada final)

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados, programação diária e lembrete do SW | `npm run test:tools` | ✅ **34/34** |
| Unitários + integração | `npm run test:ci` | ✅ **155/155** |
| E2E: funcionalidades, PWA, offline e acessibilidade (Pixel 7 + Desktop Chrome) | `npm run e2e` | ✅ **83/83** (1 cenário roda só no desktop, por usar perfil persistente próprio) |
| Auditoria de desempenho (sozinha) | `npm run e2e:perf` | ✅ **2/2** (desktop e celular) |

## Situação final dos requisitos

| Requisito da especificação | Status | Onde |
|---|---|---|
| Leitura diária determinística | ✅ | G4 |
| Leitura aleatória (4 modos, sem cortar frases nem repetir) | ✅ | G4 |
| Navegação e seleção de passagens | ✅ | G3 |
| Leitor com fonte, espaçamento, temas, marcações, menu do versículo e posição de leitura | ✅ | G3, G6 |
| Gerador de imagens (fundos, fontes, elementos, 4 formatos, ajuste automático, PNG) | ✅ | G5 |
| Compartilhamento (arquivo via Web Share, download como alternativa, texto) | ✅ | G5, G6 |
| Favoritos | ✅ | G6 |
| Histórico, sequência e retomada | ✅ | G4 |
| Anotações | ✅ | G6 |
| Busca offline (palavras, expressões, referências, destaque) | ✅ | G6 |
| Notificações diárias, com as limitações explicadas | ✅ | G7 |
| 100% offline, com o roteiro obrigatório de 13 passos | ✅ | G3–G7, [relatório](relatorio-validacao-offline.md) |
| Backup e restauração validados | ✅ | G7 |
| Segurança e privacidade (sem cadastro, rastreamento ou APIs externas) | ✅ | todos |
| Desempenho (lazy loading, Web Workers, sob demanda) | ✅ | G8 |
| Testes automatizados (unitários, integração, E2E celular/desktop, sem rede) | ✅ | todos |
| README, guia de instalação, guia de build e publicação, relatório offline | ✅ | G8 |
| Arquivos para hospedagem estática HTTPS | ✅ | `deploy/` |

## Pendências e recomendações

* **Direitos autorais:** publicar para o público só a partir de **1º/01/2028**, com autorização, ou depois de trocar a tradução. Uso pessoal ou privado não tem essa restrição. Esse é o único impedimento para a publicação.
* **Evoluções opcionais:**
  * notificações com horário exato, via push com servidor (fora do escopo "sem backend");
  * busca com radicalização ("amar" ↔ "amou");
  * Lighthouse na integração contínua.
