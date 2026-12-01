# Guia de build e publicação

O Bíblia Diária é um site **estático**: não tem servidor de aplicação nem banco de dados remoto. Basta publicar a pasta gerada pelo build em qualquer hospedagem estática com **HTTPS**, porque o Service Worker e o modo offline exigem HTTPS (ou `localhost`).

> ## ⚠️ Antes de publicar: direitos autorais
>
> O texto bíblico é a tradução do **Pe. Manuel de Matos Soares** (1956), obtida do repositório [Dancrf/biblia-db](https://github.com/Dancrf/biblia-db), que **não declara licença**.
>
> Pela lei brasileira (Lei 9.610/98, art. 41), a obra entra em **domínio público em 1º de janeiro de 2028**, 70 anos após a morte do tradutor em 1957.
>
> * **Até 2027:** uso pessoal ou privado, ou testes internos.
> * **Para publicar antes de 2028:** obtenha autorização do detentor dos direitos ou troque a tradução por uma de licença aberta. O pipeline em `tools/bible/` aceita outra fonte com o mesmo formato.
>
> Detalhes em [G1-analise-e-arquitetura.md](G1-analise-e-arquitetura.md).

## 1. Build de produção

Requisitos: Node.js 22.22+, 24.15+ ou 26+ e npm 11+.

```bash
npm ci
npm run test:tools   # confere os dados bíblicos e a programação diária
npm run test:ci      # testes unitários e de integração
npm run build        # gera os dados bíblicos (prebuild) e o app
```

Saída: **`dist/biblia-diaria/browser/`**, com cerca de 6,7 MB. É essa pasta que deve ser publicada.

| Conteúdo | Tamanho | Com compressão |
|---|---|---|
| JavaScript inicial | 420 KB | ~130 KB (brotli) |
| Dados bíblicos (73 livros, `bible/v1/`) | 4,6 MB | **~1,6 MB** (gzip ou brotli) |
| Fontes e ícones | ~1 MB | já comprimidos (woff2/png) |

Para conferir o build localmente, com Service Worker, compressão e os mesmos cabeçalhos de produção:

```bash
npm run serve:dist   # http://localhost:4300
npm run e2e          # build + testes E2E (Playwright) contra esse servidor
```

### Publicação numa subpasta (ex.: GitHub Pages)

Use o base href da subpasta. O app, as rotas, os dados e o Service Worker funcionam nela; isso foi validado no G8, inclusive offline:

```bash
npx ng build --base-href /nome-da-subpasta/
```

> No **Git Bash do Windows**, use `MSYS_NO_PATHCONV=1 npx ng build --base-href /nome-da-subpasta/`. Sem isso, o Git Bash converte `/nome-da-subpasta/` num caminho do Windows.

## 2. O que a hospedagem precisa fazer

1. **HTTPS.**
2. **Fallback de SPA:** rotas como `/biblia/jo/3` precisam devolver o `index.html`, para que um link aberto direto funcione.
3. **Compressão gzip ou brotli** para `.js`, `.css`, `.json`, `.webmanifest` e `.svg`. Ela reduz o download dos dados bíblicos de 4,6 MB para cerca de 1,6 MB.
4. **Cabeçalhos de cache:**

| Arquivos | `Cache-Control` | Por quê |
|---|---|---|
| `index.html`, `ngsw.json`, `ngsw-worker.js`, `sw.js`, `reminder-sw.js`, `safety-worker.js`, `manifest.webmanifest`, **`bible/v1/manifest.json`** | `no-cache` | Precisam ser revalidados para que atualizações do app e dos dados cheguem aos usuários |
| `*.js`, `*.css` (nomes com hash), `media/*`, `bible/v1/books/*` (nomes com hash) | `public, max-age=31536000, immutable` | O conteúdo nunca muda sob o mesmo nome |

5. **Recomendados:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

O app não usa cookies, rastreamento, CDN nem APIs externas. Todos os dados pessoais ficam no aparelho do usuário.

## 3. Arquivos prontos (pasta `deploy/`)

| Hospedagem | Arquivo | Como usar |
|---|---|---|
| **Netlify** | `deploy/netlify.toml` | Copie para a raiz do repositório como `netlify.toml`. O Netlify roda o build e publica com fallback, cabeçalhos e compressão automática. |
| **Vercel** | `deploy/vercel.json` | Copie para a raiz como `vercel.json` e importe o repositório na Vercel. A compressão é automática. |
| **GitHub Pages** | `.github/workflows/deploy-pages.yml` (**já ativo**) | Publica a cada push na `master`; veja a seção 3.1. |
| **Nginx** | `deploy/nginx.conf` | Bloco `server` completo: HTTPS, compressão, cabeçalhos, fallback e redirecionamento de HTTP para HTTPS. |
| **Apache** | `deploy/apache.htaccess` | Copie como `.htaccess` para a pasta publicada. Requer `mod_rewrite`, `mod_headers` e `mod_deflate`/`mod_brotli`. |
| **Outras** (Cloudflare Pages, Firebase Hosting, S3+CloudFront…) | — | Reproduza as regras da seção 2: fallback para `index.html`, os dois grupos de cache e a compressão. |

### 3.1 GitHub Pages: publicação automática a cada push

O workflow `.github/workflows/deploy-pages.yml` já está no repositório. A cada **push na branch `master`**, ele:

1. instala as dependências (`npm ci`);
2. roda `npm run test:tools` e `npm run test:ci`. **Se algum teste falhar, nada é publicado**;
3. gera o build com o base href certo: `/` com domínio próprio (variável `CUSTOM_DOMAIN` do workflow) ou num repositório `<usuario>.github.io`; caso contrário, `/<repositório>/`;
4. cria o `404.html`, para que links diretos como `/biblia/jo/3` funcionem;
5. publica no GitHub Pages.

Também é possível disparar uma publicação manual em **Actions → Publicar no GitHub Pages → Run workflow**.

**Para ativar (uma única vez):** no GitHub, abra **Settings → Pages → Build and deployment** e, em **Source**, escolha **GitHub Actions**. A partir do próximo push, o endereço aparece no resumo da execução, em **Actions**.

#### Domínio próprio: `biblia.servicosmsc.com.br`

O workflow está configurado com `CUSTOM_DOMAIN: biblia.servicosmsc.com.br`, então o app é gerado para a **raiz** do domínio. Para funcionar:

1. **DNS:** um registro `CNAME` de `biblia` apontando para `mardoniosc.github.io`. Esse registro já está configurado e respondendo.
2. **GitHub:** em **Settings → Pages → Custom domain**, informe `biblia.servicosmsc.com.br` e salve. O GitHub confere o DNS e emite o certificado HTTPS, o que pode levar de minutos a algumas horas.
3. Quando o certificado estiver pronto, marque **Enforce HTTPS**. Isso é obrigatório: o Service Worker e o modo offline só funcionam em HTTPS.
4. **Ordem:** faça o passo 2 **antes** de publicar com o domínio, ou logo em seguida. Um build para a raiz `/` não funciona no endereço antigo `…github.io/BibliaDiaria/`. Depois que o domínio está registrado, o GitHub redireciona o endereço antigo para o novo.
5. **Recomendado:** verifique o domínio na sua conta (**Settings da conta → Pages → Verified domains**, com um registro TXT no DNS). Isso impede que outra conta do GitHub use o seu subdomínio.

Para voltar ao endereço `github.io`, deixe `CUSTOM_DOMAIN` vazio no workflow e remova o domínio em *Settings → Pages*.

**Antes de ativar**, releia o aviso de direitos autorais no início deste guia. O site publicado é **público**: no plano gratuito, o Pages só funciona em repositório público, e o próprio repositório já contém o texto da tradução em `data-source/`.

**Limitações do GitHub Pages:**

* não aceita cabeçalhos próprios: todos os arquivos recebem cache de 10 minutos, então uma nova versão pode levar até cerca de 10 minutos para ser notada pelo app;
* o primeiro acesso por link direto (ex.: `/BibliaDiaria/biblia/jo/3`) responde com status 404, mas o app abre normalmente;
* a compressão gzip é automática.

O comportamento foi simulado localmente (subpasta, `404.html` com status 404 e cache de 10 min): link direto no primeiro acesso, "pronto para uso offline", e leitura e busca sem internet funcionaram.

## 4. Depois de publicar: checklist

1. Abra o site em HTTPS e vá em **Ajustes → Uso offline → Ver status**. A tela deve chegar a **"Aplicativo pronto para uso offline!"**, com os três itens verificados: Bíblia, app e busca.
2. Nas DevTools (Rede), confira que `bible/v1/books/*.json` vêm com `content-encoding: br` ou `gzip`, e que `ngsw.json` vem com `cache-control: no-cache`.
3. Ative o modo avião, feche o navegador, reabra o site e leia, busque, sorteie, gere uma imagem e anote.
4. **Para publicar uma nova versão:** rode o build e publique de novo. Quem já usa o app vê o botão **"Atualizar app"** na próxima abertura (ou em até 6 horas). Se os dados bíblicos mudarem (nova `dataVersion`), o app baixa a nova versão sozinho e preserva favoritos, histórico e anotações.

## 5. Medir com o Lighthouse (opcional)

O Lighthouse não faz parte das dependências do projeto. Para auditar um build local:

```bash
npm run serve:dist
npx lighthouse http://localhost:4300 --view --preset=desktop
npx lighthouse http://localhost:4300 --view   # perfil móvel
```

A auditoria de desempenho automatizada do projeto (`e2e/perf.spec.ts`) mede FCP/LCP, o JavaScript transferido, as tarefas longas e os tempos de busca e leitura. Os resultados estão no [relatório do G8](G8-relatorio.md).
