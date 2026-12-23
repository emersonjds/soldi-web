# Soldi Web Security Charter

Soldi Web is the Next.js static export that people open in the browser, served by Caddy, which also passes `/api` to the Soldi API on the same origin. The API, its database, its passwords, sessions, limits and e-mails live in the `soldi-api` repository and follow the charter kept there.

## Principles

### I. The API decides access, the page only follows

Never rely on a check in the browser to protect data or an action. Every private value MUST come from an API answer to the signed-in session, and the exported pages MUST never contain any user's data.

- Why: the exported pages are public files that anyone can download and change, so a rule that lives only in the page protects nothing.

### II. The session never reaches JavaScript

Always leave the session in the `HttpOnly` cookie that the API sets. Never read, copy or store a session token, a password or a reset token in browser storage, a readable cookie or a query string.

- Why: one injected script could read the token and take the whole account to another machine.

### III. Links that carry a token are handled as passwords

Always read a reset or verification token from the URL fragment, remove it from the address bar before anything else runs, and send it only in the body of a request to the API. Never let it reach monitoring, a log or another page.

- Why: whoever sees a reset link can take the account, and addresses are copied into histories, reports and logs.

### IV. Money data leaves the browser with the session

Always clear cached answers and every per-user value kept in the browser when a session ends, whether by sign-out, account deletion, expiry or revocation from another device. Never keep in browser storage more personal data than a feature needs.

- Why: phones and computers are shared, and the next person must not find the last person's finances on the screen or in storage.

### V. Text from people, links and the API is untrusted in the page

Always render outside text through React's escaping, and never place it in raw HTML, a script or a style. Always validate URL parameters before use, redirect only to fixed paths inside the app, and neutralize spreadsheet formulas in every exported cell.

- Why: unchecked text is how a script runs in a finance dashboard, how a trusted link lands on a fake sign-in page, and how an exported file runs a formula.

### VI. Money is exact

Always carry amounts as the API's decimal strings or as whole cents, and never let a floating-point number decide an amount that is shown or sent.

- Why: rounding drift silently corrupts balances, and a user can no longer trust what the product shows.

### VII. Monitoring never sees people or money

Never send amounts, e-mails, names, notes, tokens, cookies, request or answer bodies, or user ids to Sentry or any other outside service. Monitoring MUST strip them in the browser, before an event leaves.

- Why: error trackers are read by more people and kept longer than the database, so a leak there exposes users without anyone breaking in.

### VIII. One origin, with protective headers on every answer

Always serve the pages and the API from one origin and never enable CORS. Every page MUST carry HSTS, frame denial, no content sniffing, a strict referrer policy and a Content Security Policy that allows only the scripts of that build and only the hosts the app really calls.

- Why: headers are the safety net when another control slips, and a wide policy is a net with holes.

### IX. The proxy tells the API the truth about the client

Always hand the API the client address and scheme that the hosting edge recorded, without adding or rewriting them. The proxy MUST be reachable only through that edge, and an API answer's own security and cache headers MUST win over the proxy's defaults.

- Why: the API limits password guessing by client address and marks cookies as secure by scheme, so a false value disables both.

### X. The repository and the bundle are public

Never commit a secret, and never put one in a `NEXT_PUBLIC_` variable, a build argument or an image layer. Always load secrets from the environment or the CI secret store, and give each CI job only the secrets it needs.

- Why: anyone can read the repository, its whole history and the shipped JavaScript, so a secret placed there is already lost.

### XI. Dependencies and the delivery pipeline are pinned and watched

Always install from the frozen lockfile, pin CI actions and container images by digest, run the production image as a non-root user, and check dependencies for known advisories in CI. Every pin MUST have something that proposes its update. Never ship a build tool as a runtime dependency.

- Why: most breaches through software arrive in someone else's code. Pinning stops silent swaps, and watching the pins stops them from growing old with known holes.

## Baseline discipline

Lagune holds this charter, every principle, every time. A principle is not suspended because a control looks small, familiar, or unlikely to be hit. This is not a judgement call.

### Only the controls the project needs

Lagune recommends and applies only the controls this project's context calls for. A control the project does not need is never added for completeness, and a generic checklist is not thoroughness. Every later phase acts on what the system actually does, never on what it might hypothetically do.

- Why: effort spent on risks the project does not have buries the risks it does have. Fewer, right-sized controls are easier to apply, prove, and keep true than a checklist no one finishes.

### Prefer the simplest vetted control

When a control is needed, reach for the safest option already proven, in order: a control this project already has, then a platform or framework built-in, then a well-maintained vetted library, and only then custom code. Never hand-roll a security primitive (cryptography, escaping, authentication, sessions) that a vetted standard already provides. A new dependency is new attack surface, justified and not assumed. Code, an endpoint, or a feature the project does not use is attack surface too, so removing it is itself a control.

- Why: hand-rolled security is where subtle, unaudited bugs live, and a second control duplicating an existing one is the one that gets forgotten and drifts. Boring, standard controls are easier to audit and harder to get wrong, and less surface is less to defend.

### When a control seems skippable

A control is held even when a reason to skip it feels reasonable:

- "Too small to need a control": small gaps are where breaches start.
- "Already handled elsewhere": assumed coverage is exactly how gaps hide.
- "Unlikely to be hit": attackers target the path no one is watching.
- "It works, ship it": working and safe are different claims, and the charter requires both.

## Governance

- This charter guides every security decision in each Lagune phase, and every change to it is reviewed and approved by the maintainer (Emerson Silva). Product and architecture decisions that touch a principle are recorded in `docs/specs/decisions.md`, and a decision that conflicts with a principle amends this charter first.
- It holds only what a deterministic check cannot capture, so it never repeats a control that linters or automated tools already enforce (`pnpm audit`, Biome, typecheck).
- Amendments follow semantic versioning: MAJOR when a principle is removed or redefined, MINOR when one is added or materially expanded, PATCH for wording.

Version: 2.0.0 | Ratified: 2026-11-14
