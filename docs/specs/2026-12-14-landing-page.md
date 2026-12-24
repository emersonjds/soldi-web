# Soldi landing page (SOL-249)

Build brief. UX and copy follow industry standard; the owner reviews after using it. Page copy is pt-BR, everything else English.

## 1. Goal

`/` becomes a public, prerendered, indexable landing page for Soldi that explains the promise ("Seu mês no verde") in one scroll and sends people to `/criar-conta` or `/entrar`. App routes (`/mes`, `/entrar`, `/criar-conta`, `/onboarding`) do not change. A signed-in visitor sees `Abrir o Soldi` instead of the signup CTAs, with no redirect and no flash for crawlers.

Out of scope: `/privacidade` and `/termos` (wait on SOL-251, the LGPD decision), so the footer links to neither. No new UI library, no motion library, no client-side images of other products.

## 2. Findings that shape the build

- Production is a static export (`web/next.config.mjs`: `output: "export"` when `NODE_ENV=production`), served by Caddy/axum with a hashed CSP (`web/scripts/csp-hashes.mjs` hashes every inline `<script>` of the export). Consequences: no server code on `/`; `sitemap.xml` and `robots.txt` must be `force-static` metadata routes; `images.unoptimized` is true, so `next/image` does no resizing and the build must ship the right sizes itself.
- `web/public/` does not exist. Slice 2 creates it only if an image is needed (see section 4).
- `web/src/app/page.tsx` is `<SessionGate>{null}</SessionGate>` and `page.test.tsx` asserts the redirect to `/entrar`. Both are replaced. `SessionGate` itself is untouched (used by the app shell).
- Session lookup already exists: `meQuery` / `useMe` in `web/src/entities/user/session.tsx` (`GET /api/auth/me`, 401 resolves to `null`, `staleTime: Infinity`). `QueryProvider` is mounted in the root layout, so a client component on `/` can use `useMe()` without extra wiring.
- Root layout (`web/src/app/layout.tsx`) already sets `lang="pt-BR"`, Inter + Nunito via `next/font`, and a default `metadata` from `APP_CONFIG.meta` (description already says "Seu mês no verde ... de graça pra sempre e open source").
- Brand is "Mel, pêssego e menta" (D51, teal `--brand: #357a6d`, soft `#e6f1ee`, logo marks `--logo-1..5`). Tokens: `web/src/styles/presets/soldi.css`, `docs/design/tokens.md`. Use semantic classes only (`bg-brand`, `text-brand-foreground`, `bg-brand-soft`, `text-muted-foreground`, `bg-hero`, `--income`, `--expense`); no raw hex in components.

## 3. Style reference: Virtia (structure and rhythm only)

Read from `/Users/emerson/Documents/workspace/virtia/virtia-lp/src`:

- `components/home-page.tsx` is a flat list of full-width `<section>`s in a shell: Hero, proof strip, transformation (how it works), capabilities (features), differentiators, about, brief (CTA), FAQ, footer.
- Each section: `aria-labelledby` + `id`, content in `mx-auto max-w-7xl px-4 sm:px-6`, vertical rhythm `py-24 sm:py-32`, a small eyebrow label above an `h2` (`SectionHeading`), `gap-12` between heading and body, two-column grid from `lg` (heading sticky on the left for FAQ).
- Hero: `min-h-svh`, one `h1` with fluid size `clamp(2.6rem, 9vw, 7.5rem)`, tight leading, staggered `animate-lift` on eyebrow/h1/sub/CTAs via inline `animationDelay`, two CTAs stacked on mobile and in a row from `sm`.
- FAQ: native `<details>/<summary>` with an `h3` inside, a `+` that rotates on `group-open`, no JS.
- Motion: CSS keyframes plus `@supports (animation-timeline: view())` for scroll reveals, wrapped in `@media (prefers-reduced-motion: reduce)` overrides; `content-visibility: auto` (`offscreen-lazy`) on below-the-fold sections.
- `robots.ts` and `sitemap.ts` are `dynamic = "force-static"` metadata routes using a shared `absoluteUrl`.

Do not borrow: its dark "ink" palette, three.js hero, mono eyebrow styling, grid backgrounds, copy.

Soldi adaptation: light page on `bg-background`, hero on `bg-hero`, headline in the heading font (Nunito), warm and calm instead of techy. Rhythm: sections `py-16 sm:py-24` (Soldi is lighter than Virtia), max width `max-w-6xl`, eyebrow in `text-brand` small caps-free sentence case, `h2` `text-3xl sm:text-4xl`.

## 4. Imagery decision

Existing PNGs: about 100 real-app captures in `soldi-web/docs/design/screens/SOL-*/` (Mês, Lançar, Contas fixas, Cofrinhos, Para onde vai, Meu ano at 375/1024/1280/1440) plus Stitch mockups in `docs/design/stitch-v3/` and in `soldi-app/docs/design/{stitch,reference}/`. `soldi-app` has no device-check PNGs (only Expo cache icons).

Every real capture is stale: they were taken 2026-11-10 to 2026-11-24, before the teal palette picker (SOL-184/185, 2026-11-25) and the soft category re-tone (SOL-183, merged 2026-12-13). They show the old violet palette (confirmed on `SOL-70/mes-375.png` and `SOL-74/lancar-375.png`). Publishing them would show a product that no longer looks like the brand on the page around it. The Stitch files are design mockups, not the product. Several are also full-page strips (`SOL-81/mes-375.png` is 375x3284, `SOL-63/mes-seeded-375.png` is 375x3350) that would need cropping.

Decision: no existing PNG is copied. Every feature uses an illustrative composition of real Soldi components with sample data, rendered in the current palette, labelled by a small caption "Exemplo com dados fictícios". This keeps the page on-brand, weightless (no image bytes), crisp at any DPR and automatically in sync with the design system. Nothing from another product is imitated.

Follow-up for a later card, not this one: capture fresh seeded screenshots (375 and 1440 of Mês only) with the existing e2e seed and swap them into the hero. Until then the images table is empty.

Real components to compose (all under `web/src/shared/ui/`, all pure presentational; `Money`/`TierPill`/`SplitBar` call `useCurrency()`, so the composition files are small `"use client"` islands. Check `useCurrency` has a default without a provider; if not, wrap in the landing widget with `BRL`):

- `thermometer-strip.tsx` `ThermometerStrip({ tier, marker })` + `tier-pill.tsx` `TierPill({ tier, amount, forecast })` + `@/shared/lib/tier` (`TIER_LABEL`, `TIER_ORDER`, `TIER_STYLE`): the green/yellow/red projection.
- `money.tsx` `Money` / `SignedMoney`: all amounts.
- `split-bar.tsx` `SplitBar`: Diário split / Para onde vai.
- `dash-card.tsx` `DashCard`, `@/components/ui/card`: framed panels.
- `category-icon.tsx`: category chips in Lançar and Para onde vai.
- `logo-mark.tsx` `LogoMark`, `wordmark.tsx` `Wordmark`: header and footer.
- `illustrations.tsx` (`IncomeIllustration`, `LedgerIllustration`, `ProjectionIllustration`, `CofrinhoIllustration`): the how-it-works steps.
- `@/components/ui/button` (`buttonVariants`, `asChild`) with `brand-button.tsx` `BrandButton` for primary CTAs; `@/components/ui/accordion` is NOT used for FAQ (see section 5.7).

No `button-link.tsx` exists in Soldi; use `<BrandButton asChild><Link href=...>` and `<Button asChild variant="outline"><Link ...>` with `next/link`.

## 5. Sections, in order

Page shell: `<header>` (sticky not required) + `<main id="conteudo">` + `<footer>`. A "Pular para o conteúdo" skip link (visually hidden until focused) is the first focusable element.

### 5.1 Header

- 375: `LogoMark` + `Wordmark` on the left, one button on the right: `Entrar` (outline, min 44 px). No hamburger, no nav links (single-page, five anchors do not justify a menu at 375).
- 1440: same bar inside `max-w-6xl`, plus text links `Como funciona` (#como-funciona), `Recursos` (#recursos), `Código aberto` (#codigo-aberto), `Perguntas` (#perguntas), then `Entrar` and `Começar grátis` (brand). Links hidden below `lg`.
- Signed in: right-hand buttons are replaced by one `Abrir o Soldi` (see section 6).

### 5.2 Hero (`id="topo"`)

- Eyebrow: `Finanças pessoais, de graça pra sempre`
- h1 (the only h1): `Seu mês no verde.`
- Sub: `Veja com antecedência o que entra e o que sai, e saiba se o mês fecha no verde, no amarelo ou no vermelho antes de ele acabar. Sem planilha, sem custo e com código aberto.`
- CTAs: primary `Começar grátis` -> `/criar-conta`; secondary `Entrar` -> `/entrar`. Signed in: single primary `Abrir o Soldi`.
- Microcopy under CTAs: `Sem cartão de crédito. Seus dados são seus.` (do not claim anything about LGPD or storage beyond this).
- Store row: two disabled-looking badges (not links, `aria-disabled="true"`, `role="img"` with label): `App Store` and `Google Play`, each with `em breve` text. Text: `Aplicativos para iOS e Android em breve. Use no navegador agora.`
- Visual: composition "Mês" card: `Money size="hero"` `R$ 1.248,90` labelled `Previsto para o fim do mês`, `TierPill tier="green" forecast`, a full `ThermometerStrip tier="green"` with `marker`, and two lines `Entradas R$ 6.200,00` / `Saídas R$ 4.951,10` (`Money income` / `outflow`). Caption `Exemplo com dados fictícios`.
- 375: stacked, text first (left aligned), CTAs full width (`w-full`, `h-12`), composition below; hero min height `min-h-[calc(100svh-4rem)]` is NOT forced; let content define height so no empty space on short phones. Padding `pt-10 pb-16`.
- 1440: two columns `grid-cols-[1.1fr_0.9fr]`, text left, composition right, vertical centre; h1 `text-6xl`.
- h1 size: `text-[clamp(2.5rem,9vw,4.5rem)] leading-[1.02] font-extrabold tracking-tight`.

### 5.3 How it works (`id="como-funciona"`)

- Eyebrow `Como funciona`; h2 `Três passos para saber como o mês termina`.
- Steps (ordered list `<ol>`, each an `<li>` with number, `h3`, text, small illustration):
  1. `Lance o que entra e o que sai` / `Registre uma entrada, uma conta ou um gasto do dia a dia em poucos toques. Contas fixas e cartões entram uma vez só e se repetem sozinhos.` Illustration `LedgerIllustration`.
  2. `Veja o mês inteiro, não só hoje` / `O Soldi soma o que já aconteceu com o que ainda vai acontecer e projeta o saldo do fim do mês.` Illustration `ProjectionIllustration`.
  3. `Ajuste antes de apertar` / `O termômetro mostra se o mês fecha no verde, no amarelo ou no vermelho. Dá tempo de mudar o rumo.` Illustration `IncomeIllustration`.
- 375: single column, steps stacked with a thin vertical connector line. 1440: three columns, connector horizontal.
- CTA at the end of the section: none (hero and final CTA carry it).

### 5.4 Features (`id="recursos"`)

- Eyebrow `Recursos`; h2 `Tudo para o seu dinheiro, em um lugar`; sub `Seis ferramentas simples, feitas para o uso diário no celular.`
- Six feature blocks, alternating image/text on `lg` (text and composition), stacked at 375 with composition under the text. Each: `h3`, 1-2 sentence text, a composition, caption `Exemplo com dados fictícios` on the first only (one note in the section sub is enough: place it once under the h2 sub as `Telas de exemplo, com dados fictícios.`).

  1. `Mês` - h3 `Mês: o termômetro da projeção` / `Um painel com o saldo de hoje, as entradas, as saídas e a projeção do fim do mês, com um termômetro de cinco faixas.` Composition: `ThermometerStrip tier="yellow"` + `TierPill forecast` + `Money size="figure"`.
  2. `Lançar` - h3 `Lançar: entrada, conta ou diário` / `Três tipos de lançamento: Entrada para o que chega, Conta para o que vence e Diário para os gastos do dia, com categoria, data e repetição.` Composition: static mock of the three-segment control (`Entrada`, `Conta`, `Diário`, Diário selected) built from `toggle-group`-style markup (no state) plus `Money size="display"` `R$ 42,90` and three `CategoryIcon` chips.
  3. `Contas fixas e cartões` - h3 `Contas fixas e cartões` / `Cadastre o que vence todo mês e acompanhe a fatura de cada cartão. O Soldi lembra do que falta pagar e conta isso na projeção.` Composition: a list of three rows (`Aluguel 05`, `Internet 12`, `Cartão Nu 20`) with `Money` and a `Pago`/`A pagar` badge (`@/components/ui/badge`).
  4. `Cofrinhos` - h3 `Cofrinhos: metas que você enxerga` / `Separe dinheiro para uma viagem, uma reserva ou qualquer meta e veja quanto falta.` Composition: `@/components/ui/progress` bar `Viagem R$ 1.800,00 de R$ 3.000,00` using `Money`.
  5. `Meu ano` - h3 `Meu ano: quanto você economizou` / `Compare mês a mês e veja a economia do ano inteiro de uma vez.` Composition: 12 CSS bars (div heights from a constant array; no chart lib) with month initials and a `Money` total.
  6. `Para onde vai` - h3 `Para onde vai: gastos por categoria` / `Descubra em que categorias seu dinheiro realmente vai e onde dá para cortar.` Composition: `SplitBar` plus three category rows with `CategoryIcon` and percentage.
- All sample figures in one file `widgets/landing/model/sample-data.ts` (typed constants, strings with `.` decimals as the API contract; no `any`).
- 375: composition full width inside a `bg-brand-soft` rounded-2xl container, `p-4`. 1440: two-column `grid-cols-2 gap-16`, odd rows reversed with `lg:[&:nth-child(even)]:*:first:order-2` or explicit `order` classes.

### 5.5 Free and open source (`id="codigo-aberto"`)

- Eyebrow `Gratuito e aberto`; h2 `De graça pra sempre. Código aberto de verdade.`
- Text: `O Soldi não tem plano pago, anúncios nem pegadinha. O código é público: você pode ler, auditar, sugerir melhorias ou rodar a sua própria cópia.`
- Three link cards (external, `target="_blank" rel="noopener noreferrer"`, name with `(abre em nova aba)` in `sr-only`):
  - `Site e painel` / `soldi-web` -> `https://github.com/emersonjds/soldi-web`
  - `API` / `soldi-api` -> `https://github.com/emersonjds/soldi-api`
  - `Aplicativo` / `soldi-app` -> `https://github.com/emersonjds/soldi-app`
- Each card is one anchor, `min-h-16`, whole card clickable.
- 375: cards stacked. 1440: three columns. Section background `bg-brand-soft`.
- Do not claim a license name; the build agent checks `LICENSE` in the three repos and adds `Licença: <name>` only if all three agree.

### 5.6 Final CTA band

- h2 `Comece o mês no verde.` / sub `Crie sua conta em menos de um minuto. É de graça.` / CTAs as in hero (`Começar grátis`, `Entrar`; signed in: `Abrir o Soldi`). Store note repeated: `iOS e Android em breve.`
- Hero CTAs and this band are the only two places with the signup CTA (header has its own on `lg`).

### 5.7 FAQ (`id="perguntas"`)

h2 `Perguntas frequentes`. Native `<details>/<summary>` with `h3` in the summary (Virtia pattern; zero JS). Items:

1. `O Soldi é mesmo de graça?` / `Sim. Não existe plano pago nem anúncio. O projeto é mantido como código aberto.`
2. `Quais dispositivos posso usar?` / `Hoje o Soldi funciona no navegador do celular ou do computador, em getsoldi.app. Os aplicativos para iOS e Android estão em breve.`
3. `O que é o termômetro?` / `É a projeção de como o mês deve fechar, somando o que já aconteceu com o que ainda está previsto. Ele mostra cinco faixas, do verde ao vermelho, para você agir cedo.`
4. `O Soldi conecta na minha conta do banco?` / `Não. Você lança os valores e o Soldi cuida do resto. Nada de acesso ao seu banco.` (Verify against the product before publishing: no bank connection exists in the feature list.)
5. `Posso controlar cartões de crédito?` / `Pode. Cadastre o cartão, acompanhe a fatura e o Soldi inclui o que vence na projeção do mês.`
6. `Posso ver ou rodar o código?` / `Pode. O código do site, da API e do aplicativo está no GitHub. Os links estão na seção Código aberto.`
7. `Como apago minha conta?` / `Em Ajustes, dentro do app, você encontra a opção de excluir a conta.` (`web/e2e/delete-account.spec.ts` confirms the flow exists.)

Also emit the same Q and A as `FAQPage` JSON-LD (see section 7).

- 375: single column, summary row `min-h-14`, plus icon `size-10`. 1440: two columns `lg:grid-cols-[1fr_1.6fr]`, heading sticky on the left.

### 5.8 Footer

- `Wordmark`, one line `Seu mês no verde.`, links: `Entrar`, `Começar grátis`, `GitHub` (soldi-web repo), `Como funciona`, `Perguntas`. No `/privacidade` and no `/termos`.
- Line `© 2026 Soldi. Código aberto.` (compute the year at build in the server component, not hardcoded).
- 375: stacked, left aligned. 1440: wordmark left, links in a row right.

## 6. Signed-in detection that keeps the page static

- `app/page.tsx` stays a server component with no data fetching: it renders `<LandingPage />` and exports `metadata`. The prerendered HTML always contains the anonymous CTAs (`Começar grátis`, `Entrar`), which is what crawlers and no-JS visitors get.
- One tiny client component `widgets/landing/ui/landing-cta.tsx` (`"use client"`) wraps every CTA group (header, hero, final band). It calls `useMe()`. While loading, on error, or when the result is `null` it renders the anonymous children passed in from the server (so there is no layout shift and no flash). When `me.data` is a user it renders a single `Abrir o Soldi` button linking to `user.onboarded ? "/mes" : "/onboarding"`. No `router.replace`, no `SessionGate`.
- A signed-in visitor sees the anonymous buttons for the length of one request, then a swap in place. Reserve identical button height (`h-12`) so the swap shifts nothing. Never hide the CTAs with `visibility`/`opacity` waiting for the query.
- The call is `GET /api/auth/me` through the existing `meQuery`, so it is cached with the rest of the app (`staleTime: Infinity`) and the app shell reuses it when the visitor clicks in. A 401 is the normal anonymous outcome and is already handled (`null`). Hydration cost is the same bundle as every other route; no new dependency.
- Shared helper `appEntryHref(user)` lives next to the component (one line); do not duplicate `redirectFor`.

## 7. SEO

All static, no new dependency.

- `web/src/app/page.tsx` exports `metadata` (this overrides the default in `layout.tsx` for `/` only):
  - `title`: `Soldi: seu mês no verde` (`title.absolute`)
  - `description`: reuse `APP_CONFIG.meta.description`.
  - `alternates.canonical`: `https://getsoldi.app` (set `metadataBase: new URL("https://getsoldi.app")` in `layout.tsx` and use `"/"`).
  - `openGraph`: `type: "website"`, `locale: "pt_BR"`, `siteName: "Soldi"`, same title/description, `url`.
  - `twitter`: `card: "summary_large_image"`.
  - `robots`: index, follow.
- Open Graph image: `web/src/app/opengraph-image.png` (1200x630, file convention, picked up by `metadata` automatically in the export) and `opengraph-image.alt.txt` containing `Soldi: seu mês no verde`. Produce it once with Playwright by screenshotting a throwaway page (logo, h1 `Seu mês no verde.`, brand soft background, the hero thermometer composition); the throwaway page is not committed. Keep the PNG under 150 KB (palette-reduce if needed).
- `web/src/app/robots.ts`: `export const dynamic = "force-static"`; rules `allow: "/"`, `disallow` for app routes that must not be indexed (`/mes`, `/onboarding`, `/ajustes`, `/contas-fixas`, `/cofrinhos`, `/meu-ano`, `/para-onde-vai` and the rest of the `(app)` group; list them from `web/src/app/(app)`), `sitemap: "https://getsoldi.app/sitemap.xml"`, `host: "https://getsoldi.app"`.
- `web/src/app/sitemap.ts`: `force-static`, one entry: `https://getsoldi.app/` (`changeFrequency: "monthly"`, `priority: 1`). `/entrar` and `/criar-conta` are added too, priority 0.5 (public auth pages).
- JSON-LD: one `<script type="application/ld+json">` in the page with `SoftwareApplication` (name, `applicationCategory: "FinanceApplication"`, `operatingSystem: "Web"`, `offers.price: "0"`, `priceCurrency: "BRL"`, `inLanguage: "pt-BR"`, `url`) and the `FAQPage`. The CSP script (`csp-hashes.mjs`) hashes inline scripts; verify the JSON-LD block does not produce a CSP violation (data blocks are not executed, but the e2e CSP check in section 10 covers it).
- Web app routes get `robots` noindex through the robots.txt disallow only; do not change their metadata in this card.

## 8. Animation

CSS only, no library, no JS observers.

- Hero entrance: `animate-lift` on eyebrow, h1, sub, CTAs, composition; stagger 0/80/160/240/320 ms via inline `animationDelay`. Keyframe: `translateY(12px) -> 0` only, since a half-faded text fails the contrast audit (SOL-284), 500 ms ease-out, `animation-fill-mode: both`. Hero content must be fully visible with animations off.
- Section reveal on scroll: `reveal-up` guarded by `@supports (animation-timeline: view())` with `animation-timeline: view(); animation-range: entry 0% entry 35%`. Browsers without support show content immediately (no hidden-by-default state: the initial opacity is only set inside the `@supports` block).
- Thermometer: segments fill left to right with a 3 x 60 ms stagger on first view (CSS, `animation-delay` via `style`).
- Define keyframes and utility classes in `web/src/app/globals.css` under a `/* landing */` block. A `@media (prefers-reduced-motion: reduce)` block sets `animation: none !important` and `opacity: 1; transform: none` on all of them.
- `content-visibility: auto` with `contain-intrinsic-size: auto 600px` on sections 5.3 to 5.8 (below the fold).
- No parallax, no looping animation, no auto-play, nothing animating `width`/`height`/`top` (transform and opacity only).

## 9. Accessibility and performance

- One `h1` (hero); `h2` per section; `h3` for steps, features and FAQ questions; no skipped levels.
- Landmarks: `header`, `nav aria-label="Principal"` (lg only), `main`, `footer`; each `section` has `aria-labelledby`. Skip link first.
- Touch targets at least 44 px (`h-11` minimum; CTAs `h-12`); FAQ summary rows at least 56 px; text links in the footer `min-h-11 inline-flex items-center`.
- Contrast: body text `text-foreground` on white, secondary `text-muted-foreground` (`#5f6670` on white is about 5.9:1, passes AA); never use `--brand` below 18 px bold on `bg-brand-soft` unless measured at 4.5:1 or more (`#357a6d` on white is about 5.3:1; on `#e6f1ee` it is about 4.5:1, borderline, so use `--brand-hover` `#2c6a5e` for text on soft backgrounds). Tier colors always travel with a text label (`TierPill`), per the existing component contract.
- Decorative compositions: `aria-hidden` on purely visual parts; the thermometer keeps its `<meter>` label from `ThermometerStrip`; one `sr-only` sentence per composition describing the sample (`Exemplo: o mês fecha com R$ 1.248,90 no verde.`).
- Store badges are non-interactive: not focusable, not links.
- Visible focus ring on every interactive element (existing `ring` token).
- Performance: no images shipped (compositions are DOM), fonts are the two already loaded by the root layout (no extra font); the only client JS on `/` is `landing-cta.tsx` plus what the root layout already ships; no `framer-motion`, no chart library.

## 10. Acceptance criteria

Unit (Vitest + Testing Library, tests in `__tests__` next to the code per project convention, or beside the file if the repo's existing pattern puts `*.test.tsx` next to sources as in `web/src/app/page.test.tsx`; follow what `entities/user/session.test.tsx` does):

1. `landing-cta.test.tsx`: with `anonymous()` stub the anonymous children render (`Começar grátis` -> `/criar-conta`, `Entrar` -> `/entrar`) and no `Abrir o Soldi`.
2. Same file: with a stubbed onboarded user, the anonymous buttons are replaced by one `Abrir o Soldi` link with `href="/mes"`; with a not-onboarded user the `href` is `/onboarding`.
3. Same file: while the query is pending the anonymous CTAs are present (no flash of nothing), and `router.replace` is never called.
4. `app/page.test.tsx` rewritten: renders the landing page, asserts exactly one `h1` with `Seu mês no verde.`, and that `router.replace` was not called for an anonymous visitor.
5. `sitemap.test.ts` / `robots.test.ts`: the default exports return the canonical URLs and the `sitemap` line.
6. Coverage stays above 90 % in all four metrics for the new files.

E2E (Playwright, `web/e2e/landing.spec.ts`):

1. `/` renders (200), has one `h1` and the title `Soldi: seu mês no verde`, and the response HTML (request with JS disabled, `javaScriptEnabled: false`) contains `Começar grátis`.
2. No clip at 375, 1024, 1280 and 1440 using `clippedOffenders` from `web/e2e/clipped.ts`, plus `document.documentElement.scrollWidth <= innerWidth` (no horizontal scroll).
3. CTA hrefs: `Começar grátis` -> `/criar-conta`, `Entrar` -> `/entrar` (header, hero and final band); GitHub cards point to the three repos with `rel` containing `noopener`.
4. Signed-in swap: sign in through the existing helper used by other specs, load `/`, expect `Abrir o Soldi` visible with `href="/mes"`, no navigation away from `/`.
5. `GET /sitemap.xml` and `GET /robots.txt` respond 200 with the expected content type and the canonical host.
6. No Content Security Policy violation on `/` (extend `web/e2e/csp.spec.ts` with `/`; it already skips locally without Caddy and fails in CI).
7. Every `button`/`a` in the viewport at 375 measures at least 44 px high.
8. With `prefers-reduced-motion: reduce` emulated, the hero h1 has `opacity: 1` immediately.

Quality gates before merge (main session): typecheck clean, `biome check` 0 errors, full `vitest run`, e2e for the card, one `pnpm build` (static export succeeds, `out/index.html`, `out/sitemap.xml`, `out/robots.txt` exist), and a single owner-facing pass of 2 screenshots (375 and 1440 of `/`) only for the final review.

## 11. Build split (two slices, about 15 minutes each, `opus`, TDD)

Model file to copy: `widgets/month-header` (widget folder layout) and `entities/user/session.test.tsx` (stub patterns, `anonymous()`).

### Slice 1: route, header, hero, how it works, SEO files

Touches:
- `web/src/app/page.tsx` (replace), `web/src/app/page.test.tsx` (rewrite)
- `web/src/app/layout.tsx` (`metadataBase` only)
- `web/src/app/robots.ts`, `web/src/app/sitemap.ts` and their tests
- `web/src/app/opengraph-image.png`, `web/src/app/opengraph-image.alt.txt`
- `web/src/app/globals.css` (landing keyframes, reduced-motion block)
- New `web/src/widgets/landing/`: `index.ts`, `ui/landing-page.tsx`, `ui/landing-header.tsx`, `ui/landing-hero.tsx`, `ui/hero-month-card.tsx`, `ui/how-it-works.tsx`, `ui/landing-cta.tsx`, `ui/__tests__/landing-cta.test.tsx`, `model/sample-data.ts`, `model/app-entry-href.ts`
- `web/e2e/landing.spec.ts` (renders, hrefs, signed-in swap, no clip, sitemap/robots), `web/e2e/csp.spec.ts` (add `/`)

Slice 1 ends with the page rendering header, hero, how it works and a minimal footer placeholder is NOT allowed: render only the sections that exist, so slice 1 is shippable on its own.

### Slice 2: features, open source, final CTA, FAQ, footer

Touches (all in `web/src/widgets/landing/`):
- `ui/features.tsx` plus `ui/compositions/` (`month-composition.tsx`, `launch-composition.tsx`, `bills-composition.tsx`, `cofrinhos-composition.tsx`, `year-composition.tsx`, `spending-composition.tsx`)
- `ui/open-source.tsx`, `ui/final-cta.tsx`, `ui/faq.tsx`, `ui/landing-footer.tsx`
- `model/faq-items.ts` (single source for the FAQ list and the `FAQPage` JSON-LD), `model/sample-data.ts` (extend), `ui/json-ld.tsx`
- `ui/landing-page.tsx` (add the sections in order)
- Extend `web/e2e/landing.spec.ts` (FAQ opens, GitHub links, footer has no `/privacidade` or `/termos`, no clip with all sections)

Each slice runs only its own unit tests, typecheck, lint and one build; the agent takes at most 2 screenshots of `/`, only if the layout is in doubt. The full `verify` runs once in the main session before merge. Slice 2 starts after slice 1 is merged to the card branch so both agents never edit `landing-page.tsx` at the same time.

## 12. Open decisions for the build (not resolved here)

- Whether `useCurrency()` works without a provider on `/` (decides if compositions need a wrapper).
- License name for the open source block (read `LICENSE` in the three repos; omit if unclear or different).
- FAQ answer 4 (no bank connection) and 7 (account deletion in Ajustes) must be checked against the product before publishing.
- Whether `soldi-api` and `soldi-app` repos are public at the exact URLs given (check with `gh repo view`; if a repo is private or missing, drop its card instead of linking a 404).
- Fresh seeded screenshots of the current palette to replace the Mês composition in a follow-up card.

## Resolved before the build (2026-12-14)

- License: soldi-web is AGPL-3.0 (its LICENSE file). soldi-api and soldi-app have no license detected by GitHub, so their cards say "código aberto" without naming a license.
- All three repos (emersonjds/soldi-web, soldi-api, soldi-app) are public: keep the three cards.
- FAQ facts checked: Soldi has no bank connection (every entry is typed by the person), and the account can be deleted in Ajustes › Minha conta (`features/delete-account`).
- `useCurrency()`: the build checks whether it works outside the settings provider; if not, the landing formats money with an explicit BRL value.
- Open Graph image: 1200×630 PNG produced once with Playwright from the hero at build time and committed to `web/public/og.png`.


## 8b. Motion pass (owner ask 2026-12-14, supersedes the limits in section 8)

The owner wants the landing to move like his other two landing pages, qore-lp and virtia-lp. Section 8 was too quiet. Build a third slice that adds this motion, reusing their patterns instead of inventing new ones:

- Pattern sources (read, adapt to Soldi's tokens; do not copy brand, copy or colours):
  - `~/Documents/workspace/startups/qore/qore-lp/src/app/globals.css` and `src/components/sections/hero.tsx` (word-by-word headline `word-up`, `reveal-up`, `pop-in`, `animation-timeline: view()` and `scroll(root)`), `coverage-marquee.tsx` (marquee), `market-data.tsx` (count-up on view with IntersectionObserver + requestAnimationFrame), `features-story.tsx` (scroll story).
  - `~/Documents/workspace/virtia/virtia-lp/src/app/globals.css`, `src/components/home-page.tsx`, `stack-marquee.tsx`, `client-wall.tsx` (`word-up`, `rise`, `lift`, `pulse-ring`, `marquee`), and `src/components/webgl/ignition-scene.tsx` for how a WebGL hero scene is lazy-loaded and gated.
- What Soldi gets:
  1. Hero headline `Seu mês no verde.` reveals word by word (`word-up`), then sub and CTAs rise in stagger.
  2. A thin scroll-progress bar under the header driven by `animation-timeline: scroll(root)` (CSS only).
  3. The hero composition: the thermometer fills tier by tier, the projected balance counts up from R$ 0 to the sample value on first view, and the month pill flips from amarelo to verde once (a short story: "the month turns green").
  4. Every section below the fold reveals with `reveal-up` on `view()`, cards staggered.
  5. A marquee of category chips (Mercado, Aluguel, Luz, Salário, Cofrinho Viagem …, using `CategoryIcon` and the new soft palette) between How it works and Features, paused on hover and focus.
  6. Feature cards lift on hover (`lift`), the primary CTA has a soft `pulse-ring` every few seconds.
  7. Hero background: an ambient animated layer. Use a CSS/SVG gradient field in the mel/pêssego/menta tokens by default. A three.js scene is allowed only if it follows virtia's gating exactly: dynamically imported after idle, only at ≥ 1024 px, not under `prefers-reduced-motion`, not when `navigator.deviceMemory` ≤ 4 or `saveData` is on, and the page must be complete without it. Soldi's audience uses 2–3 GB phones: the phone layout never loads WebGL.
- Rules kept: transform and opacity only; every keyframe off under `prefers-reduced-motion` with the content fully visible; nothing hidden by default outside an `@supports` or JS-ready guard; loops (marquee, pulse) stop under reduced motion and when the tab is hidden; Lighthouse performance on mobile does not drop below the slice-2 baseline by more than 5 points.
- Tests: unit tests for the count-up (reaches the final value; renders the final value immediately under reduced motion) and the marquee (duplicated track is `aria-hidden`); e2e `expectNoClipped` at the four widths still passes with animations on, and one e2e under `reducedMotion: "reduce"` asserts the h1 and CTAs are visible without waiting.
