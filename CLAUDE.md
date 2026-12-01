## Projeto Bíblia Diária (regras específicas)

- UI, rotas e documentação em português do Brasil; texto bíblico exibido exatamente como na fonte (após o pipeline de sanitização).
- Nunca inventar texto ou referências bíblicas; nunca renumerar versículos (a numeração tem lacunas — veja docs/G1-analise-e-arquitetura.md).
- PrimeNG NÃO é usado (licença comercial desde 21.1). Use Angular CDK + Tailwind.
- Ícones: `<app-icon name="kebab-name" />` com dados do pacote `lucide` registrados em `src/app/shared/icons.ts` (não usar `@lucide/angular`: infla o bundle inicial).
- Dados bíblicos: nunca editar `data-source/`; correções vão em `tools/bible/errata.json` ou `sanitize.ts`. Rodar `npm run test:tools` após mudar.
- Programação da leitura do dia: `src/app/core/data/daily-plan.ts`, entradas `[referência, âncora]` na numeração desta tradução (Salmos pela Vulgata). O build valida cada entrada contra o texto; mudou a lista, incremente `DAILY_PLAN_VERSION`.
- Hora e aleatoriedade em serviços: injete `CLOCK` / `RANDOM_SOURCE` (`core/utils/clock.ts`) em vez de usar `Date.now()`/`Math.random()` direto, para manter os testes determinísticos.
- Gerador de imagens: `core/image/*` é puro (sem Angular) e testável sem canvas; o texto bíblico vai para a imagem exatamente como na tradução (nunca trocar aspas nem cortar frases: se não couber, avisar e bloquear a exportação).
- `app-db.ts` não pode importar Angular (é usado no Web Worker); o token DI fica em `app-db.token.ts`.
- Tokens de cor semânticos do Tailwind: `canvas`, `surface`, `surface-2`, `ink`, `muted`, `line`, `brand`, `accent`, `accent-ink`.
- IndexedDB via `APP_DB` (Dexie). Mudanças de esquema: nova entrada em `core/db/migrations.ts` + teste.
- Testes: `npm run test:tools`, `npm run test:ci` (Vitest) e `npm run e2e` (Playwright no build de produção); desempenho à parte com `npm run e2e:perf` (roda sozinho). Rodar todos antes de publicar.
- Publicação: GitHub Pages em https://biblia.servicosmsc.com.br via `.github/workflows/deploy-pages.yml` (push na master); ver `docs/guia-publicacao.md` e `deploy/`. Arquivos sem hash no nome (index.html, ngsw.json, sw.js, reminder-sw.js, bible/v1/manifest.json) precisam de `Cache-Control: no-cache`.

You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
