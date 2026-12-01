# G7 — Lembrete diário, backup e auditoria da PWA: relatório

> Data: 2026-12-01 · Status: **aprovado** (todos os critérios atendidos)

## O que foi desenvolvido

### Lembrete diário (Ajustes → "Lembrete diário")

* **Configuração:** ativar ou desativar o lembrete e escolher o horário, com a opção de alterá-lo depois. O ativar é um interruptor acessível (`role="switch"`). Ao ativar, o app pede permissão para notificações; sem ela, o lembrete continua funcionando pelo aviso na tela e pelo calendário.
* **Três formas, porque uma PWA sem servidor não consegue garantir horário exato:**
  1. **Com o app aberto:** um timer dispara no horário escolhido. Com a aba visível, aparece um **aviso na tela inicial** ("Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé." e o botão "Ler agora"). O aviso some quando há uma leitura no dia. Com a aba em segundo plano, aparece a **notificação do sistema**.
  2. **Em segundo plano (Periodic Background Sync):** funciona no Chrome e no Edge com o app instalado. O Service Worker (`public/reminder-sw.js`) acorda quando o navegador decide, lê as configurações e o histórico direto do IndexedDB e notifica apenas se o horário já passou, se ainda não houve leitura hoje e se o lembrete do dia ainda não foi exibido. Clicar na notificação abre a leitura do dia.
  3. **Calendário (.ics):** gera um evento diário com alarme (RFC 5545, horário local). É a opção confiável no **iPhone e iPad**, onde PWAs não agendam notificações.
* **Explicação na tela:** "Como funcionam os lembretes" descreve as limitações (sem horário exato, o navegador decide o momento, iOS 16.4+ só com o app na Tela de Início) e o estado de cada mecanismo naquele aparelho.
* **Uma vez por dia:** a data do último lembrete (`meta.lastReminder`) é compartilhada entre o app e o Service Worker, e as verificações do app rodam uma de cada vez.

### Backup e restauração (Ajustes → "Backup e restauração")

* **Exportar:** gera o arquivo JSON `biblia-diaria-backup-AAAA-MM-DD.json`, versionado, com favoritos, anotações, histórico, leituras do dia, configurações e posição de leitura. **A Bíblia não entra no backup.**
* **Importar valida o arquivo antes de gravar qualquer coisa:**
  * tamanho máximo de 20 MB;
  * JSON válido;
  * formato e versão (um backup de versão mais nova é recusado, com orientação);
  * cada registro é **reconstruído campo a campo**: livro e capítulo conferidos no catálogo, intervalos coerentes, datas reais e plausíveis, ids seguros e limites de tamanho;
  * campos desconhecidos (inclusive `__proto__`) são descartados;
  * registros inválidos são ignorados, e a tela informa quantos.
* **Antes de restaurar, a tela mostra um resumo** do backup (data, quantidades e registros ignorados) e oferece dois modos:
  * **Mesclar (recomendado):** acrescenta o que não existe. Não apaga nada, não duplica favoritos do mesmo trecho, mantém a anotação editada mais recentemente e não altera as configurações.
  * **Substituir tudo:** **pede confirmação** antes de apagar os dados pessoais do aparelho.
* **Transação única:** a restauração é tudo ou nada. Depois dela, favoritos, anotações, histórico, configurações e a posição de leitura são recarregados na tela.

### PWA: atualização, instalação e auditoria

* **Atualizações:** o app procura uma nova versão ao abrir, a cada 6 horas e ao voltar para o primeiro plano. Ao encontrar, mostra o botão "Atualizar app" no cabeçalho. O estado irrecuperável do Service Worker também oferece recarregar.
* **Ajustes:**
  * "Verificar atualizações", que mostra se o app já está na versão mais recente ou se há uma nova versão pronta;
  * **instalação:** o botão "Instalar aplicativo" (`beforeinstallprompt`, Chrome/Edge/Android), a instrução do iOS (Compartilhar → "Adicionar à Tela de Início") ou "Instalado neste aparelho";
  * o link para o status do uso offline.
* **Teste de atualização real:** o servidor de testes, apenas com `E2E_HOOKS=1`, publica uma "nova versão" só para o navegador do teste (via cookie). Ele altera o `index.html` e recalcula o hash SHA-1 no `ngsw.json`, como um deploy de verdade.

## Arquivos

Criados:

* `src/app/core/reminder/reminder-logic.ts` e `public/reminder-sw.js` (importado pelo `sw.js`).
* `src/app/core/backup/backup-format.ts` e `backup-store.ts`.
* `src/app/core/services/reminder.service.ts`, `backup.service.ts` e `install.service.ts`.
* `src/app/core/utils/download.ts`.
* `src/app/features/settings/reminder-settings.ts` e `backup-settings.ts`.
* Testes:
  * `src/app/core/reminder/reminder.spec.ts`, `src/app/core/backup/backup.spec.ts` e `src/app/core/services/g7-services.spec.ts`;
  * `tools/reminder-sw.spec.ts`, que compara a decisão do Service Worker com a do app;
  * `e2e/pwa-g7.spec.ts` e `e2e/reminder.spec.ts`.

Alterados:

* `offline.service.ts`: verificação periódica e estado irrecuperável.
* `settings-page.ts`, `dashboard-page.ts` (aviso do lembrete) e `app.ts`.
* `favorites`, `annotations`, `reading-history`, `settings` e `bible-reader` services: recarregamento após a restauração.
* `meta.model.ts` (`lastReminder`) e `public/sw.js`.
* `tools/serve-dist.mjs` (simulação de nova versão nos testes; `reminder-sw.js` sem cache) e `playwright.config.ts`.
* `e2e/helpers.ts`: esperas de 60 s.

## Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Pipeline de dados, programação diária e lembrete do SW | `npm run test:tools` | ✅ **34/34** |
| Unitários + integração | `npm run test:ci` | ✅ **154/154** |
| E2E (Pixel 7 + Desktop Chrome, build de produção) | `npm run e2e` | ✅ **73/73** (1 cenário roda só no desktop, por usar perfil persistente próprio) |

Cobertura nova:

* **Regras do lembrete:**
  * só depois do horário, se ativo, sem leitura no dia e uma vez por dia;
  * próximo horário (hoje ou amanhã);
  * `.ics` válido (CRLF, RRULE diária, alarme, escapes).
* **Mesma decisão no app e no Service Worker:** o teste percorre **216 combinações** comparando as duas versões, com a mesma data local e a mesma mensagem.
* **ReminderService:**
  * aviso na tela com o app visível e notificação com o app em segundo plano;
  * **três verificações simultâneas mostram uma única notificação**;
  * no dia seguinte, o lembrete volta;
  * o aviso some após a leitura;
  * mudar o horário reabre o lembrete do dia.
* **Atualizações:** o app procura nova versão ao iniciar, avisa só quando ela está pronta (`VERSION_READY`) e trata o estado irrecuperável.
* **Backup:**
  * ida e volta idêntica num aparelho vazio, sem a Bíblia;
  * arquivos inválidos: não JSON, outro formato, versão futura, sem dados, estrutura errada, mais de 100 mil itens;
  * **registros adulterados ignorados**: livro inexistente, capítulo fora do livro, intervalo invertido, data absurda, id com `../`, texto gigante, `__proto__`, data inexistente, tipo de leitura inválido;
  * as configurações são normalizadas;
  * mesclar não apaga, não duplica e mantém a anotação mais recente, e mesclar de novo não altera nada;
  * substituir apaga os dados locais.
* **E2E:**
  * **atualização real:** nova versão publicada → o botão "Atualizar app" aparece → a versão antiga segue em uso até o clique → o app recarrega na v2;
  * "Verificar atualizações" e a linha de instalação nos Ajustes;
  * **auditoria:**
    * os caches `app-shell` e `fonts-and-icons` estão no Cache Storage, com todos os arquivos de pré-carga;
    * o IndexedDB tem as 10 tabelas esperadas, 73 livros, 1.334 capítulos e 35.591 versículos, mais de 25 mil termos no índice, e o índice está na mesma versão dos dados;
  * **lembrete:**
    * ativar com permissão concedida e configurar o horário;
    * `.ics` baixado com o evento diário às 06:30;
    * o aviso aparece na tela inicial às 08:00 e some depois da leitura do dia;
    * axe sem violações graves nos Ajustes;
  * **Service Worker de verdade:** `BD_REMINDER.check()` lê o IndexedDB e devolve "skip" antes do horário, mostra a notificação ("shown") depois dele e não repete no mesmo dia;
  * **backup:**
    * exportar (sem a Bíblia);
    * arquivo de outro app recusado;
    * registro adulterado ignorado;
    * restaurar mesclando num "outro aparelho" e conferir favoritos e anotações;
    * substituir com confirmação, sem duplicar.

## Problemas identificados e corrigidos

1. **Lembrete duplicado:** verificações simultâneas (ajuste salvo, nova leitura, timer) podiam mostrar o lembrete mais de uma vez no mesmo dia, porque todas liam "ainda não lembrou" antes de qualquer uma gravar. As verificações agora rodam em fila. O problema foi encontrado pelo teste unitário, que esperava 1 notificação e recebeu 3.
2. **Notificações nos testes:** o Chromium headless padrão ("headless shell") sempre nega notificações. Uma sondagem confirmou que o Chromium completo, em modo headless novo, concede a permissão como um navegador real. Os testes de lembrete usam `channel: 'chromium'`.
3. **Comparação do Service Worker:** a suíte do app roda sem acesso a arquivos, então o teste que compara a regra do Service Worker com a do app foi para a suíte de ferramentas (Node).
4. **Resultado "skip" esperado:** no teste do Service Worker, o resultado era "skip" porque o próprio app já tinha lembrado naquele dia (o aviso ao ativar). Esse é o comportamento correto, e o teste passou a simular o dia seguinte.

## Pendências e observações

* **Limitações das plataformas** (explicadas na tela):
  * nenhum navegador garante notificação em horário exato sem servidor de push;
  * Periodic Background Sync existe só no Chrome e no Edge, com o app instalado e com uso frequente;
  * no iOS, a opção confiável é o calendário.
* **Push com servidor:** permitiria horário exato, mas foge do requisito "sem backend". Fica como evolução opcional.
* **G8:** revisão final de acessibilidade e desempenho, README completo, guia de instalação, guia de build e publicação (incluindo os cabeçalhos de cache, a compressão e o `reminder-sw.js` sem cache) e relatório de validação offline.

## Critério de aprovação do G8

* As três suítes passam no build de produção, mais um **roteiro offline completo no celular e no desktop**.
* **Revisão de acessibilidade:** axe sem violações graves em todas as telas e nos 3 temas, navegação só por teclado e contraste AA.
* **Desempenho:** orçamento do bundle cumprido, Lighthouse (PWA, desempenho e acessibilidade) documentado, e nenhuma tarefa longa na instalação nem na busca.
* **Documentação:** README completo, guia de instalação (Android, iOS e desktop), guia de build e publicação em hospedagem estática HTTPS (cabeçalhos, compressão e exemplos de Netlify, Vercel, GitHub Pages, Nginx e Apache) e relatório de validação offline.
* **Direitos autorais:** aviso destacado antes da publicação pública, porque a tradução só entra em domínio público em 2028-01-01.
