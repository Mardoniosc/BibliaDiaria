# Relatório de validação offline

> Data: 2026-12-01 · Build de produção · Chromium (Playwright) em perfis de celular (Pixel 7) e desktop

## Como o app fica offline

| Camada | O que guarda | Como é validado |
|---|---|---|
| **Service Worker** (`ngsw-worker.js` + `sw.js` + `reminder-sw.js`) | App shell: `index.html`, JS, CSS, manifesto, fontes e ícones, todos pré-carregados (`prefetch`) | Todos os arquivos de pré-carga do `ngsw.json` precisam estar no Cache Storage |
| **IndexedDB** (`biblia-diaria`, Dexie, esquema v1) | Bíblia completa (73 livros, 1.334 capítulos, 35.591 versículos), índice de busca (~30 mil termos) e dados pessoais | A Bíblia só conta como pronta depois de verificar as contagens totais e por livro (`bibleReady`). O índice só conta depois de concluído e na mesma versão dos dados |
| **Geração local** | Imagens (Canvas 2D), sorteio, busca, lembrete e backup | Tudo roda no aparelho, sem nenhuma API externa |

A tela **"Aplicativo pronto para uso offline!"** só aparece quando **os três** itens estão confirmados: a Bíblia verificada no IndexedDB, o app shell inteiro no cache e o índice de busca pronto. Ter a PWA instalada **não** basta.

## Roteiro obrigatório (especificação, seção 6)

Teste automatizado: `e2e/bible.spec.ts`, *"instala online, fecha o navegador, reabre sem internet e lê"*, com perfil persistente próprio (navegador fechado de verdade entre as etapas).

| # | Passo | Como o teste executa | Resultado |
|---|---|---|---|
| 1 | Abrir a aplicação com internet | `launchPersistentContext` online → `/` | ✅ |
| 2 | Instalar a PWA | O Service Worker é registrado e controla a página; o manifest e os ícones são validados em `e2e/pwa.spec.ts` | ✅ |
| 3 | Aguardar o download dos dados | Espera "pronto para uso offline" (Bíblia + app shell + índice) | ✅ |
| 4 | Desativar a internet | Novo contexto com `offline: true` | ✅ |
| 5 | Fechar completamente o navegador | `context.close()` encerra o processo do perfil | ✅ |
| 6 | Abrir novamente | Reabre o **mesmo perfil**, já sem rede; o selo "Offline" aparece no cabeçalho | ✅ |
| 7 | Realizar leitura | Ap 22,21 (capítulo nunca aberto antes) e Jo 3,16 pelo seletor de versículos | ✅ |
| 8 | Sortear passagem | Sorteio "pequeno trecho" com texto exibido | ✅ |
| 9 | Buscar versículos | `"luz do mundo"` → 3 versículos | ✅ |
| 10 | Criar imagem | Download do PNG 1080 × 1920 conferido pelo cabeçalho do arquivo | ✅ |
| 11 | Favoritar passagem | Sl 22,1 favoritado (coração no versículo e na lista) | ✅ |
| 12 | Consultar histórico | 3 leituras do dia, incluindo João 3:16 e a leitura aleatória | ✅ |
| 13 | Criar anotação | Anotação salva e exibida no leitor | ✅ |

O cenário roda uma vez, no perfil desktop, porque usa um perfil de navegador próprio. As funcionalidades em si também são testadas sem rede no perfil de celular: `e2e/pwa.spec.ts` (app shell offline após recarregar, inclusive rotas lazy nunca visitadas).

## Outras verificações relacionadas

* **Atualização** (`e2e/pwa-g7.spec.ts`):
  * uma nova versão publicada é detectada;
  * a versão em uso segue até o usuário tocar em "Atualizar app";
  * depois disso, o app recarrega na versão nova.
* **Auditoria de armazenamento** (`e2e/pwa-g7.spec.ts`):
  * os caches `app-shell` e `fonts-and-icons` estão presentes;
  * as 10 tabelas do IndexedDB existem, com as contagens exatas da Bíblia;
  * o índice está na mesma `dataVersion` dos dados.
* **Publicação numa subpasta** (G8, validação manual automatizada):
  * build com `--base-href /biblia-diaria/` → escopo do Service Worker `/biblia-diaria/`;
  * "pronto para uso offline", leitura, busca sem rede e geração de imagem funcionando.
  * A validação revelou e corrigiu uma falha na conferência do cache (descrita no relatório do G8).
* **Atualização dos dados bíblicos** (`bible-importer.spec.ts`): instalar uma nova versão dos dados preserva favoritos, histórico e anotações.
* **Interrupção:** a instalação retoma de onde parou depois de uma falha de rede, e um arquivo corrompido (hash diferente) é rejeitado.

## Validação no site publicado (biblia.servicosmsc.com.br)

A validação no endereço real, com uma conexão real, revelou duas falhas que os testes locais não pegavam. As duas foram corrigidas e cobertas por testes:

1. **A tela parava de acompanhar o download:** ela só rechecava o cache por 15 s. Numa conexão real, o Service Worker entregou os 71 arquivos de uma vez, depois de cerca de 40 s, e a tela ficou parada em "1 de 71". Agora o acompanhamento continua até terminar (`OfflineService.watchAppShell`), sem prazo máximo. O teste unitário reproduz exatamente esse caso.
2. **A conferência não funcionava sem internet:** a lista de arquivos vinha do `ngsw.json`, que é sempre buscado na rede. Sem conexão, a tela mostrava "Não foi possível verificar o cache" mesmo com tudo guardado. Agora a última lista obtida fica no IndexedDB (`meta.appShellUrls`) e é usada quando a rede falha. Isso está coberto por teste unitário e pelo roteiro obrigatório, que já tinha falhado de forma intermitente por esse motivo.

## Limitações conhecidas (comportamento do navegador, não do app)

* **O navegador pode apagar os dados** se faltar espaço e o armazenamento não for persistente. O app pede persistência e informa o estado em *Uso offline*. Se os dados forem apagados, eles são baixados de novo na próxima abertura com internet; os dados pessoais podem ser recuperados por backup.
* **iOS:** o Safari pode limpar dados de sites não usados por várias semanas, a menos que o app esteja na Tela de Início.
* **O primeiro acesso precisa de internet** para baixar o app e a Bíblia.
