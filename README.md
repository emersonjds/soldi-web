# Soldi

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE) [![Open source](https://img.shields.io/badge/open%20source-yes-brightgreen)](https://opensource.org/license/agpl-v3)

> **Soldi - Gestão Financeira Pessoal**: de graça pra sempre, para auxiliar pessoas a gerir melhor seu dinheiro e ter previsibilidade sobre seus ganhos e gastos.

Your month at a glance: income, bills and day-to-day spending with a running balance that turns red before the money is gone. Categories tell you where it went; recurring bills and a projected end-of-month balance tell you where it is going.

Soldi replaces a spreadsheet "thermometer" kept for years. The rules are the same; the friction is not.

**Use it:** [getsoldi.app](https://getsoldi.app) — free, in Portuguese (pt-BR), works on the phone and on the desktop.

## How the repos fit

- [soldi-web](https://github.com/emersonjds/soldi-web): the web app (Next.js, in `web/`) plus the original Rust server (`crates/`).
- [soldi-api](https://github.com/emersonjds/soldi-api): the Node/Fastify API that production runs at https://getsoldi.app/api (health at `/api/health`).
- [soldi-app](https://github.com/emersonjds/soldi-app): the Expo mobile app.

## Status

Version 0.82.4, live at [getsoldi.app](https://getsoldi.app). Production now runs the web export from `web/` against soldi-api; the Rust server in `crates/` is kept as the rollback target. Release notes are in [`CHANGELOG.md`](CHANGELOG.md).

## Stack

- **Web:** Next.js 16 (static export), React 19, shadcn/ui, Tailwind 4, TanStack Query, `openapi-fetch`, Feature-Sliced Design. pnpm.
- **Rust server:** axum, sqlx and PostgreSQL, vertical slices, OpenAPI at `/api/openapi.json`.
- **Tooling:** Biome for the web app (no Prettier or ESLint on purpose: one tool, one config in `web/biome.json`); `rustfmt` and `clippy -D warnings` for Rust. `.editorconfig` and `.vscode/` carry the same rules into the editor.

## Run locally

```sh
scripts/dev.sh                     # Postgres + migrations + web build + server on :8080
```

Piece by piece:

```sh
docker compose up -d postgres      # PostgreSQL on localhost:5441
sqlx migrate run --source crates/soldi-server/migrations
cargo run -p soldi-server          # API on :8080, serves web/out when built
cd web && pnpm install && pnpm dev # web on :3000, proxies /api to :8080
cd web && pnpm build               # static export to web/out, served by the server on :8080
```

`pnpm gen:api` regenerates the web client types from the soldi-api contract.

## Layout

- `web/`: Next.js 16 app, static export, Feature-Sliced Design (`app → widgets → features → entities → shared`, imports only downward).
- `crates/soldi-server`: axum + sqlx, vertical slices (`domain`, `repo`, `service`, `handler`).
- `crates/soldi-types`: DTOs shared with the OpenAPI contract.
- `docs/specs/`: design spec, decisions (ADRs), card briefs. `docs/plans/`: implementation plans. `docs/design/`: tokens and references.

## Checks

```sh
cd web
pnpm typecheck
pnpm lint
pnpm test:coverage     # at least 90% on all four metrics
pnpm e2e               # Playwright
pnpm build
```

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
scripts/sqlx-prepare.sh --check
```

Enable the pre-commit hook once per clone:

```sh
git config core.hooksPath .githooks
```

## Release

From an up-to-date `developer` whose `CHANGELOG.md` already has a `## X.Y.Z` section:

```sh
scripts/release.sh X.Y.Z "PR title"
```

It bumps the versions, opens and merges the release PR once CI is green, tags `vX.Y.Z` and deploys the tag's `web/` image to Railway.

## Contributing

Work branches start from `developer` and merge back into it; `main` holds releases. Commits follow Conventional Commits. Cards and sprints are tracked in santi under project `SOL`, not GitHub Issues.

## License

AGPL-3.0-only. See [`LICENSE`](LICENSE).
