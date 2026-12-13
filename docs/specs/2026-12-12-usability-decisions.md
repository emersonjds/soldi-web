# Usability decisions: SOL-175, 176, 177, 178, 130, 183, 198, SOLM-41

Date: 2026-12-12. Status: decided. These decisions replace any card text that says "owner approves a visual proposal before any code". The owner reviews after use. One rule stays: no flow the owner already uses may take more taps than today.

Sources: `docs/research/2026-11-14-usability-audit.md` (audit, tap counts, items 1–15), `docs/research/2026-11-14-market-benchmark.md`, `docs/specs/research/2026-11-30-cofrinhos-benchmark.md`, `docs/design/tokens.md` (D15, D21, D22, D43, D51, D52), plus code read on `developer`.

Audience constraints for every card: Android phones with 2–3 GB RAM and a slow CPU, 375 px wide, used with one hand. Targets are 44 px and form text is 16 px. Motion uses CSS `transform`/`opacity` only, and `prefers-reduced-motion` turns smooth scroll and slides into instant changes. No new runtime dependency on web.

Web layout checks: every web card runs `expectNoClipped` at 375, 1024, 1280 and 1440 on the screens it touches.

## Platform map

| Card | Platform | Does the app already have it? |
|---|---|---|
| SOL-175 Lançar | web | No. The app's `features/add-transaction` has no "+ Nova" on the Sub row. Parity goes in a separate SOLM card. |
| SOL-176 Tap to edit | web | Yes. `widgets/transaction-list` already pushes `/transaction/[id]`. |
| SOL-177 Novo cartão | web | Yes. The app has `app/cards/new.tsx`. |
| SOL-178 Ajustes list | web | Yes. `widgets/settings-menu` is already a list of rows. |
| SOL-130 First access | web | No. The app has the same `/tour` intro (`app/tour.tsx`). Parity goes in a separate SOLM card with the same decision. |
| SOL-183 Category colors | both | The hex values live in web `styles/presets/soldi.css` and app `src/global.css`. Both change in the same release. |
| SOL-198 Duplicate deposit | web | The app deposits through `app/cofrinhos/[id]/save.tsx`. Parity goes in a separate SOLM card. |
| SOLM-41 Bill reminders | app | Not built. `expo-notifications` is not installed. |

## Build order

1. **SOL-176**: XS. It is the edit flow people use every day, and it deletes code (the action sheet). It does not depend on any other card.
2. **SOL-175**: S. It is the flow people use most (Lançar). Within the card, build in this order: last-used defaults, then the Recorrente scroll, then "+ Nova".
3. **SOL-198**: XS. It changes one toast and adds one pure function.
4. **SOL-177**: S. It is a form variant of the existing `EditBillSheet`.
5. **SOL-178**: S. It turns the redirect pages into real pages and makes the index a list.
6. **SOL-183**: S. It changes tokens, the doc and `COLOR_NAMES`. Visual risk is low because the test suite enforces the constraints.
7. **SOL-130**: S–M. It removes the forced `/tour` redirect and adds one card on Mês.
8. **SOLM-41**: M. It adds a native dependency and needs a new dev-client or EAS build, so it goes last.

---

## SOL-175 Lançar: "+ Nova" sub, Recorrente in view, last-used defaults

### Decision
1. **"+ Nova" chip.** The Sub row in `entities/category/category-chips.tsx` gets a last pill, `+ Nova`, with the same height (`h-11`) and an outline style. Tapping it opens the existing `CategorySheet` with `parentId={parent.id}` and `kind={kind}`. Its `lockedParent` path already presets the parent. In this mode the sheet shows only **Nome**, plus a sticky **Criar** button. Kind is inherited from the tab, parent is locked, and color is inherited (subs wear the parent's color, D15). The icon defaults to the parent's icon, and the icon picker stays collapsed. On save, `onSaved={pick}` returns with the new sub selected. The Sub row must render whenever a parent is picked, **even with zero children**, so "+ Nova" is always reachable. Today the row hides when `children.length === 0`.
2. **Recorrente in view.** The sheet's scroll container gets `scroll-padding-bottom` and `padding-bottom` equal to the height of the sticky Salvar bar (Tailwind `scroll-pb-*`/`pb-*`). When the Recorrente switch turns on, the block calls `scrollIntoView({ block: "nearest", behavior })` on the next frame. `behavior` is `"auto"` under `prefers-reduced-motion` and `"smooth"` otherwise. No JS height measuring.
3. **Last-used per tab.** After each successful create in `TransactionSheet`, write `localStorage["soldi:last-category:<kind>"] = category.id`. When a new draft opens on a tab, the default becomes: `initialCategory` (an explicit caller, such as Cofrinho or a bill) → the stored id, if it is still in `useCategoryChips(kind).data` (not archived, same kind) → today's fallback (`categories.data?.[0]`). Switching tabs inside the open sheet applies the same rule for the new kind. Storage is per device: it works offline and costs zero API calls.
4. **Conta fixa without "Casa".** In `features/edit-bill/edit-bill-sheet.tsx`, `fallback = draft.card ? undefined : categories.data?.[0]` changes to: no fallback. When the typed name matches the name of an existing `bill` subcategory (case- and accent-insensitive, trimmed, using `localeCompare` with `sensitivity: "base"`), that subcategory is preselected. Otherwise the select shows the placeholder and Salvar shows the field error. Seeded names (Aluguel, Luz, Internet, Água…) keep today's 5 taps.

### Why
- The audit H-finding (line 50) prescribes this exact fix: "+ Nova" on the Sub row, name only, parent and kind inherited, 4 taps. The benchmark anti-pattern "detour to settings to create a category mid-log" loses the draft (market benchmark line 148). Revolut and Mobills create in place.
- Baymard and NN/g favour smart defaults that reflect the user's last choice. Monarch and Copilot preselect from history, and Organizze remembers the last category.
- Material 3 and Apple HIG require the focused or expanded content to stay visible above fixed bars ("fixed-element-offset").
- The "Casa" preselection silently files "Academia" under Casa (audit line 88). A wrong silent default is worse than an empty one (NN/g, "Defaults"). Matching by name keeps the common seeded bills at zero extra taps.

### Taps
| Flow | Today | After |
|---|---|---|
| New sub while logging | 8 + 700 px scroll (audit) | 4: parent chip → `+ Nova` → type → Criar (returns selected) |
| Log a Diário in the habitual category | 1–2 (when it is not the first chip) | 0–1 (last-used is preselected) |
| Conta fixa, seeded name (Aluguel) | 5 (correct by luck of "Casa") | 5 (matched by name) |
| Conta fixa, new name (Academia) | 5 (wrong category) / 7 (right) | 7 (right). The 5-tap path produced a wrong record, so it is not a flow to preserve. |

### Behaviour and edge cases
- **Offline or API error on Criar:** the sheet stays open, shows `problemMessage` or the fallback copy, and keeps the typed name. The Lançar draft is untouched underneath.
- **Duplicate name under the same parent:** the API error is shown inline on Nome.
- **Stored last-used id archived or deleted:** silently ignored, and the fallback applies.
- **Editing an existing entry:** never reads or writes last-used. Only creating writes it.
- **Series:** no change.
- **Income tab:** works the same. Savings categories (`Resgate`) stay unpickable, as today.
- **Focus:** after Criar, focus returns to the new pill (the `refocus` handler already exists).

### Copy (pt-BR)
- Pill: `+ Nova`, aria-label `Nova subcategoria em {Pai}`
- Sheet title: `Nova subcategoria em {Pai}`. Field: `Nome`. Placeholder: `Ex.: Padaria`. Button: `Criar`.
- Success: no toast (the selected pill is the feedback).
- Conta fixa empty category error: `Escolha a categoria.`

### Acceptance criteria
- Unit (`category-chips`): with a parent that has zero children, the Sub row renders a single `+ Nova` button.
- Unit: clicking `+ Nova` opens `CategorySheet` with the parent locked and only Nome visible. Saving calls `onChoose` with the new category.
- Unit (`transaction-sheet`): after creating a Diário with category X, a new sheet on Diário preselects X. Entrada and Conta keep their own stored ids.
- Unit: a stored id that is missing from the list falls back to `categories.data[0]`.
- Unit (`edit-bill-sheet`): a new conta fixa with an empty name has no category selected. Typing "aluguel" selects `Casa › Aluguel`. Typing "Academia" leaves it empty, and Salvar shows `Escolha a categoria.`
- E2E: on Lançar at 375, turning Recorrente on leaves the first Frequência chip fully visible above the Salvar bar (bounding box check). `expectNoClipped` passes at 375/1024/1280/1440.
- E2E: new sub from Lançar in 4 taps, then save. The entry carries the new sub.

### Low-end notes
No new component. `localStorage` is read once on open. `scrollIntoView` is native. The sheet stays lazy, so the category sheet's chunk only loads when "+ Nova" is tapped.

### Out of scope
"Parcelado em Nx" (audit item 9), the alphabetical "Ver todas" list, removing the check badge, and app parity.

---

## SOL-176 Tap a lançamento opens Editar

### Decision
Tapping a Lista row opens `TransactionSheet` in edit mode directly. In `widgets/ledger/entry-actions.tsx`, `useEntryActions` sets `editing` instead of `acting` on select. The Editar/Excluir action sheet is removed as a menu, and its `Sheet` survives only as the **series scope prompt** (`confirming` state, `ScopeRadio`, "Excluir quais?").

Inside the form, the existing `Excluir da Série...` button (transaction-sheet line ~763) generalises:
- **Single entry:** the button reads `Excluir lançamento`. It closes the sheet, deletes, and shows the existing 5 s `Desfazer` toast (the current `destroy` path).
- **Series member:** the button reads `Excluir da Série...` and opens the scope prompt exactly as today, including the extra confirm for `all`. No undo, as today ("Desfazer would re-create a member outside its series").

Placement: a ghost destructive text button at the end of the form content, **not** in the sticky bar next to Salvar.

No swipe actions and no long-press.

### Why
- The audit (line 61, item 7) and benchmark R7 say Nubank opens the purchase in 1 tap. The Soldi app already does this. Web and app should behave the same.
- Undo is better than confirmation for reversible deletes (NN/g; Material 3 snackbar with action). The `Desfazer` toast already exists, so the single delete stays 2 taps with no confirm dialog.
- Swipe is rejected for three reasons: it cannot be discovered without onboarding (NN/g), it conflicts with the Android back gesture and horizontal scroll at 375, and it needs gesture JS on low-end CPUs. Tap opens a non-destructive form, so an accidental tap costs one tap to close.
- Keeping the destructive button away from Salvar follows Apple HIG and Material: separate destructive actions from the primary one.

### Taps
| Flow | Today | After |
|---|---|---|
| Edit an entry | 2 (row → Editar) | 1 (row) |
| Delete a single entry | 2 (row → Excluir) + 5 s undo | 2 (row → Excluir lançamento) + 5 s undo |
| Delete a series member | row → Excluir → scope → Excluir (4) | row → Excluir da Série... → scope → Excluir (4) |

### Behaviour and edge cases
- **Closing without changes:** closes silently (`onDiscard`), as today.
- **Payment of a bill** (`recurring_bill_id`), **card fatura** and **cofrinho deposit** rows: they open the same edit sheet the action sheet's Editar opened today. No path changes.
- **Delete fails (offline or 5xx):** the existing `toast.error(problemMessage ?? "Não foi possível excluir o lançamento.")` appears and the entry returns (the existing optimistic restore).
- **Keyboard:** Enter or Space on a focused row opens the sheet. Focus returns to the row on close (the `onClosed` path).
- **Reduced motion:** the sheet uses the existing shadcn `Sheet` transition, which the global reduced-motion rule already zeroes.

### Copy (pt-BR)
- `Excluir lançamento` (single), `Excluir da Série...` (series, unchanged), toast `Lançamento excluído` + `Desfazer` (unchanged).

### Acceptance criteria
- Unit (`entry-actions`): selecting a row renders the edit sheet title `Editar lançamento` and does not render the buttons `Editar` or `Excluir` from the old menu.
- Unit: single entry → `Excluir lançamento` → the delete mutation is called once, and the toast with `Desfazer` restores the entry.
- Unit: series member → `Excluir da Série...` → `Excluir quais?` radio is shown. `all` asks for the extra confirm.
- E2E: Lista at 375 → tap a row → the form is visible in 1 tap. `expectNoClipped` at 375/1024/1280/1440 with the sheet open.

### Low-end notes
Removes one sheet render per tap, which makes the change a net reduction in code.

### Out of scope
Swipe or long-press actions, bulk select, and the Planilha view.

---

## SOL-177 Novo cartão short form

### Decision
`/ajustes/contas` gets two creation entries, **Nova conta fixa** and **Novo cartão**, side by side (stacked at 375). `Novo cartão` opens `EditBillSheet` in a new `card` mode with `draft.card = true` fixed. That mode removes the Cartão switch, the Parcelada switch, Valor, Categoria and Periodicidade. The fields are:
1. **Nome** (text, placeholder `Ex.: Nubank`)
2. **Fecha dia** (the existing `DayField`)
3. **Vence dia** (the existing `DayField`)
4. Sticky **Salvar cartão**

Category is not sent: the API puts a bill that has `closing_day` in the card group (D43, `categories/service.ts`), and `bills/domain.ts` only requires `category_id` when `closing_day` is null. The Cartão switch is also removed from the `Nova conta fixa` form, so a card has one way in.

Day inputs keep the existing `DayField`: a numeric input with `inputMode="numeric"`, which types as zero taps, as in the audit.

### Why
- The audit (line 87, item 10) defines exactly this form and says "category defaulted to Cartão as the API already does".
- The owner's card model has no limit and no itemised bill, so every other field is noise.
- Mobills creates a card in about 4 taps from the card list (audit table). Separate forms for separate concepts follow NN/g's guidance against one long form for many purposes.

### Taps
| Flow | Today | After |
|---|---|---|
| Add a card (375) | 8: Ajustes → Contas fixas → Nova Conta Fixa → Cartão switch → Fecha → Dia chip → Categoria (open + pick) → Salvar | 5: Ajustes → Contas fixas → Novo cartão → (type nome, fecha, vence) → focus moves between fields by keyboard "next" → Salvar cartão. The count is Ajustes, Contas fixas, Novo cartão, Vence field tap, Salvar. |

### Behaviour and edge cases
- **Fecha and Vence validation:** 1–31 each. The error is the existing `dayError` copy. Fecha may equal Vence. The API does not restrict that, and neither does the form.
- **Editing an existing card:** keeps today's edit form (it already hides the switch when `closing_day` exists), plus `Excluir cartão` with the 5 s undo.
- **API error:** stays open with the values kept and the error inline.
- **Offline:** Salvar shows the existing network error toast. No queueing.

### Copy (pt-BR)
- Entry button: `Novo cartão`. Sheet title: `Novo cartão`. Fields: `Nome`, `Fecha dia`, `Vence dia`. Hint under Fecha: `Dia em que a fatura fecha.` Hint under Vence: `Dia de pagar a fatura.` Button: `Salvar cartão`. Success toast: `Cartão criado`.

### Acceptance criteria
- Unit (`edit-bill-sheet`): in card mode it renders exactly Nome, Fecha dia and Vence dia, with no Categoria, Valor or switches. Submit sends `{ name, due_day, closing_day, active }` with no `category_id`.
- Unit: `Nova conta fixa` no longer renders the `Cartão de crédito` switch.
- E2E: Ajustes → Contas fixas → Novo cartão → save at 375 in 5 taps. The card appears in the list under Cartão. `expectNoClipped` at the four widths.

### Low-end notes
Same component, fewer fields rendered.

### Out of scope
Card limit, itemised fatura and card brand icons.

---

## SOL-178 Ajustes as a list of rows

### Decision
`/ajustes` becomes one column (`max-w-2xl`, at every width) of grouped rows. It reuses the existing `Row`/`Rows` components in `ajustes/page.tsx` (min-h-16, chevron). Every section moves to its own real page, replacing today's `SettingsRedirect` anchors. `SettingsNav` and the long page are removed.

| Group | Row → page | Page content (existing components) |
|---|---|---|
| Organização | Contas fixas → `/ajustes/contas` | unchanged |
| | Categorias → `/ajustes/categorias` | unchanged |
| Termômetro | Termômetro → `/ajustes/termometro` | `ThermometerForm` + `DailyEstimateForm` (both feed the projection) |
| | Saldo inicial → `/ajustes/saldo-inicial` | `OpeningForm` |
| Preferências | Moeda → `/ajustes/moeda` | `CurrencyForm` |
| | Cores do app → `/ajustes/cores` (new route) | `PalettePicker` |
| Conta | Minha conta → `/ajustes/conta` | `AccountSection` |
| Ajuda | Como funciona → `/tour?replay=1` | unchanged |
| *(separated)* | **Apagar lançamentos** → `/ajustes/apagar` | `DeleteEntriesForm` |

Apagar sits last, in its own group with a top margin (`mt-8`), shown in destructive text colour with the `Trash2` icon. It is the only red element on the page. The version line stays at the foot.

Each sub-page has a back link `‹ Ajustes` (44 px) and an h1. The Ajustes header becomes `Ajustes` with no subtitle. The month switcher is hidden on `/ajustes/*`, as audit line 96 asks.

**Calibragem at 375:** in `features/edit-settings/thermometer-form.tsx`, the tier list `grid grid-cols-2 … lg:grid-cols-5` becomes `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5`. One tier per row at 375, with the label on the left and the value on the right (`flex justify-between`). The row of inputs (`sm:grid-cols-2 xl:grid-cols-4`) is already one column at 375. On its own page the form gets the full width, with no `lg:grid-cols-[1fr_3fr]` squeeze.

### Why
- Audit line 95 and item 12 say the dedicated sub-pages already exist but render one 4,400 px page.
- iOS Settings, Material 3 list-detail, the Soldi app's own `settings-menu`, and Nubank's profile all use the same pattern: rows to sub-pages.
- "Destructive-nav-separation" (ui-ux guideline, HIG): dangerous actions stay apart and at the end.
- Small pages load less: each page mounts only its form, so the low-end phone does not render seven forms at once.

### Taps
| Flow | Today | After |
|---|---|---|
| Change a termômetro cut | 1 (Ajustes) + scroll | 2 (Ajustes → Termômetro), no scroll |
| Contas fixas / Categorias | 2 | 2 |
| Apagar lançamentos | 1 + ~3,000 px scroll | 2 |

The deep links `/ajustes/termometro` etc. land in 1 tap from anywhere that links to them. Today they redirect to an anchor.

### Behaviour and edge cases
- **Old anchor URLs** (`/ajustes#termometro`): `ajustes/page.tsx` reads `location.hash` once and `router.replace`s to the matching sub-page. `redirects.test.tsx` is updated to assert this.
- **Settings load error:** each page keeps `WithSettings` and its `PageError` retry.
- **lg+ sidebar:** the app shell sidebar stays. The list is not master-detail, so there is no second layout to maintain.

### Copy (pt-BR)
- Rows (label / hint):
  - `Contas fixas` / `Aluguel, luz, internet`
  - `Categorias` / `Grupos e subcategorias`
  - `Termômetro` / `Faixas de cor e diário previsto`
  - `Saldo inicial` / `Quanto havia quando você começou`
  - `Moeda` / `Real (R$)`, using the current value
  - `Cores do app` / `Vale só neste aparelho`
  - `Minha conta` / `E-mail, senha e sair`
  - `Como funciona` / `Entradas, saídas, projeção e economia`
  - `Apagar lançamentos` / `Não dá para desfazer`
- Back link: `Ajustes`.

### Acceptance criteria
- Unit (`ajustes/page.test.tsx`): renders 9 links with the hrefs above, `Apagar lançamentos` last and in its own list, and no form.
- Unit: each sub-page renders its form (for example, `/ajustes/termometro` renders the `Calibragem` inputs and `Diário previsto`).
- Unit (`redirects.test.tsx`): `/ajustes#dados` → `/ajustes/apagar`, `#moeda` → `/ajustes/moeda`, `#termometro` → `/ajustes/termometro`, `#conta` → `/ajustes/conta`.
- E2E: `expectNoClipped` at 375/1024/1280/1440 on `/ajustes` and `/ajustes/termometro`. At 375 every tier card's value is fully inside the viewport.

### Low-end notes
Each sub-page bundles only its form, so the first paint of Ajustes is a static list.

### Out of scope
New settings, renaming forms, and the Minha conta content.

---

## SOL-130 First access: one card on Mês, not a forced tour

### Decision
Drop the forced 4-step `/tour` after onboarding. In `entities/user/session.tsx`, remove `if (!user.tour_seen) return "/tour"`. Instead, while `user.tour_seen === false`, Mês shows one dismissible **"Primeiros passos"** card under the hero. It has three short lines (Entradas, Saídas e Diário, Projeção) that mirror the tour's first three steps, and two buttons:
- Primary **`Lançar primeiro gasto`**: opens Lançar on Diário and calls `POST /api/me/tour-seen`.
- Ghost **`Entendi`**: hides the card and calls `POST /api/me/tour-seen`.

`tour-seen` is reused as is, so the API needs no change.

Replay stays in Ajustes: `Como funciona` → `/tour?replay=1` renders the existing `WelcomeTour` deck, which is unchanged and is now reference-only.

Empty Mês (no entries) also shows the line `Lance seu primeiro gasto para ver a projeção do mês.` with the same Lançar button, even after the card is dismissed. Empty states are the permanent hint, and the card is the once-only hint.

Coach marks over real screens are rejected.

### Why
- The audit (line 34, item 14) counts 11 screens before the first log, and two "Passo 1 de 4" sequences read as a loop. Its fix: "fold the tour into one dismissible card on Mês".
- NN/g ("Mobile tutorials: skip them") says deck-of-cards tutorials are skipped and forgotten, and contextual, pull-style help in empty states works better.
- The benchmark lists YNAB's and Monarch's heavy onboarding as an anti-model for this audience (lines 123–124).
- Coach marks need overlay positioning, layout reads on scroll and resize, and re-anchoring on route change. That is costly JS on 2–3 GB phones and breaks with the keyboard open. Most users skip them anyway.

### Taps
| Flow | Today | After |
|---|---|---|
| Sign-up to first log | 11 screens (audit), of which the tour is 4 taps (or 1 via Pular) | Tour screens: 0. Card → `Lançar primeiro gasto` = 1 tap to Lançar. |
| Replay the tour | Ajustes → Como funciona (2) | 2 (unchanged) |

### Behaviour and edge cases
- **`POST tour-seen` fails or is offline:** the card hides locally (React Query cache set optimistically) and the POST retries on the next app open, because the card shows again only if the server still says `false`.
- **Existing users with `tour_seen = true`:** never see the card.
- **Users mid-tour at deploy:** `/tour` without `replay` still works and still marks the tour seen.
- **Reduced motion:** the card appears without a slide, with an opacity transition only.

### Copy (pt-BR)
- Title: `Primeiros passos`
- Lines:
  - `Entrada: o dinheiro que chega, como salário.`
  - `Conta e Diário: o que sai, fixo ou do dia a dia.`
  - `A projeção mostra como seu mês vai fechar.`
- Buttons: `Lançar primeiro gasto`, `Entendi`
- Empty Mês: `Lance seu primeiro gasto para ver a projeção do mês.` Button: `Lançar`

### Acceptance criteria
- Unit (`session`): a signed-in user with `tour_seen: false` on `/` is **not** redirected to `/tour`.
- Unit (Mês): with `tour_seen: false` the card renders. `Entendi` calls the tour-seen mutation once and removes the card. With `tour_seen: true` it is absent.
- Unit: `Lançar primeiro gasto` opens the transaction sheet on Diário and marks the tour seen.
- Unit: `/tour?replay=1` renders 4 steps and never calls tour-seen. `/tour` still calls it.
- E2E: sign-up → onboarding → lands on Mês with the card. `expectNoClipped` at the four widths with the card shown.

### Low-end notes
No overlay library, no measuring and no extra route at first access. One static card.

### Out of scope
Shortening onboarding (dropping the Moeda step, grouped chips): that is audit item 14, part 1, in its own card. Also app parity.

---

## SOL-183 Soft category palette

### Decision
Re-tone the 24 `cat-*` tokens to soft families: honey, peach and terracotta, mint and sage, plus muted cool hues (dusty blue, periwinkle, lavender, mauve, slate). The method:
- **Keep each token's hue family**, so seeded categories keep their identity. Mercado stays honey, Comida fora peach, Transporte blue.
- **Lower OKLCH chroma** from about 0.10–0.24 (mean ~0.15) to about 0.04–0.12 (mean ~0.095).
- **Lightness 0.54–0.67.**

White glyph contrast of 3:1 caps lightness, which makes "soft" mean **low chroma at mid lightness, not pastel**. A true pastel honey cannot carry a white icon.

The values were found by a constrained search that uses the exact `palette.test.ts` math. All checks pass with margin:

- every token ≥ 3.06:1 against white (glyph and card)
- all 276 pairs ≥ 0.0516 OKLab
- the seeded 15 ≥ 0.0336 (protan) and 0.0334 (deutan)
- the 12 defaults ≥ 0.0517 under tritan
- `cat-11` (Guardado in the split bar) ≥ 0.093 from `--primary` and `--split-daily` under all four visions. tokens.md documents ≥ 0.098 today, so this is a slight loss, accepted.

| Token | Category (seed) | Family | OKLCH | Hex | White |
|---|---|---|---|---|---|
| cat-1 | Mercado | honey | oklch(0.661 0.1 86) | `#ae8e44` | 3.11 |
| cat-2 | Comida fora | peach | oklch(0.587 0.119 32) | `#b85f4e` | 4.39 |
| cat-3 | Transporte | dusty blue | oklch(0.54 0.11 261) | `#496eae` | 5.09 |
| cat-4 | Saúde | rose | oklch(0.62 0.086 17) | `#b47073` | 3.81 |
| cat-5 | Lazer | lavender | oklch(0.647 0.1 310) | `#a17dbc` | 3.40 |
| cat-6 | Aluguel | periwinkle | oklch(0.665 0.101 266) | `#7792d2` | 3.08 |
| cat-7 | Luz | honey-olive | oklch(0.602 0.107 96) | `#948029` | 3.90 |
| cat-8 | Internet | muted teal | oklch(0.595 0.098 207) | `#158f9c` | 3.86 |
| cat-9 | Cartão | mauve | oklch(0.549 0.095 345) | `#985a7e` | 5.12 |
| cat-10 | Assinaturas | muted violet | oklch(0.541 0.092 305) | `#7b619a` | 5.23 |
| cat-11 | Salário / Economia | sage mint | oklch(0.66 0.047 136) | `#85997d` | 3.07 |
| cat-12 | Extra | mint | oklch(0.57 0.087 147) | `#538559` | 4.31 |
| cat-13 | Verde-azulado | mint teal | oklch(0.644 0.104 187) | `#26a198` | 3.17 |
| cat-14 | Framboesa | dusty pink | oklch(0.601 0.102 349) | `#ad668a` | 4.16 |
| cat-15 | Oliva | olive | oklch(0.558 0.099 114) | `#737a2f` | 4.61 |
| cat-16 | Azul-petróleo | steel blue | oklch(0.581 0.099 237) | `#3783ae` | 4.18 |
| cat-17 | Ameixa | plum | oklch(0.594 0.099 315) | `#956ca7` | 4.22 |
| cat-18 | Marrom | caramel | oklch(0.592 0.102 62) | `#a96f38` | 4.19 |
| cat-19 | Ardósia | slate | oklch(0.606 0.037 253) | `#738498` | 3.83 |
| cat-20 | Verde-escuro | leaf | oklch(0.622 0.1 142) | `#63965d` | 3.47 |
| cat-21 | Vinho | soft rose | oklch(0.672 0.102 11) | `#cc7b86` | 3.11 |
| cat-22 | Telha | terracotta | oklch(0.539 0.096 29) | `#9f574d` | 5.32 |
| cat-23 | Anil | soft indigo | oklch(0.604 0.099 270) | `#6a7ebd` | 3.94 |
| cat-24 | Malva | orchid | oklch(0.674 0.098 339) | `#be7eaa` | 3.11 |

The hex values go into `styles/presets/soldi.css` as lowercase 6-digit values, because the test regex is `#[0-9a-f]{6}`. The same hex values go into app `src/global.css`. `COLOR_NAMES` in `entities/category/category-sheet.tsx` takes the family names above in pt-BR, as shown in the Color names list below. `docs/design/tokens.md` lines 93–95 get the new table, and line 69's split-bar ΔE is recomputed. Tokens stay hex rather than CSS `oklch()`, so old Android WebViews do not need fallbacks.

#### Color names (pt-BR, for `COLOR_NAMES`)

| Token | Name | Token | Name | Token | Name | Token | Name |
|---|---|---|---|---|---|---|---|
| cat-1 | Mel | cat-7 | Mostarda | cat-13 | Menta-água | cat-19 | Ardósia |
| cat-2 | Pêssego | cat-8 | Turquesa | cat-14 | Rosa-antigo | cat-20 | Folha |
| cat-3 | Azul-céu | cat-9 | Malva | cat-15 | Oliva | cat-21 | Rosa |
| cat-4 | Rosé | cat-10 | Violeta | cat-16 | Azul-aço | cat-22 | Terracota |
| cat-5 | Lavanda | cat-11 | Sálvia | cat-17 | Ameixa | cat-23 | Anil |
| cat-6 | Pervinca | cat-12 | Menta | cat-18 | Caramelo | cat-24 | Orquídea |

### Why
- D51 ("Mel, pêssego e menta" brand palette) and the owner's request: category circles currently read as saturated primaries next to a soft brand.
- WCAG 1.4.11 requires 3:1 for non-text UI. D22 requires CVD separation (Machado 2009). Lower chroma at constant contrast is how Material 3 tonal palettes and Monarch/Copilot category colors get a calm look without losing legibility.

### Behaviour and edge cases
- **Stored categories keep their token names**, so there is no data migration. Every circle re-renders with the new hue.
- **Alternative brand palettes (D52):** they do not touch `cat-*`, so there is no change.
- **Charts** (category breakdown, year review) use the same tokens, so they inherit the change.

### Acceptance criteria
- `palette.test.ts` passes unchanged.
- `split-bar.test.tsx` passes.
- `category-sheet` tests are updated to the new `COLOR_NAMES`.
- Visual: one screenshot each of Lançar (Diário chips) and Para onde vai at 375 and 1440 (a new token set justifies the visual check).

### Low-end notes
CSS variables only, with zero JS.

### Out of scope
Icon redesign and dark-mode variants (the app has none today).

### Reproduce
The search script is a Node script, about 90 lines. It uses OKLCH→sRGB, the `palette.test.ts` math verbatim, and simulated annealing with 250k iterations and seed 777. Re-running it is optional: the tests are the guard.

---

## SOL-198 Duplicate cofrinho deposit hint

### Decision
Detection happens after the deposit is saved, with **undo first and never a block**. When a deposit is created in `TransactionSheet` (category is a cofrinho: a child of the `is_savings` group), check `thisMonth.data`, which the sheet already loads through `useTransactions(todayISO().slice(0,7))`. If it already holds an entry with the **same `category_id`, same `date` and same `amount`** (other than the one just created), the success toast changes:
- From `Lançado` to `Guardado de novo: {valor} em {cofrinho} hoje.`
- Its duration goes from 5 s to 8 s.
- It gets the action **`Desfazer`**, which deletes the just-created entry. This reuses the same delete mutation and restore pattern as `entry-actions` `destroy`.

No dialog, no inline warning before saving, and the Salvar button is never disabled.

The check is a pure function, `isLikelyDuplicate(entries, created)`, in `entities/transaction`. It is unit-tested.

### Why
- Undo beats confirmation for reversible, low-cost actions (NN/g "Confirmation dialogs"; Gmail undo-send). Intentional double deposits are legitimate (for example, splitting a salary into the same cofrinho), so blocking would punish real use.
- The cofrinhos benchmark (line 49) keeps the deposit flow exactly as is. This card adds only a safety net.

### Taps
| Flow | Today | After |
|---|---|---|
| Normal deposit | unchanged | unchanged (0 added) |
| Undo an accidental duplicate | find entry → open → Excluir → (2–3) | 1 (`Desfazer` on the toast) |

### Behaviour and edge cases
- **Different date (backdated) or amount:** no hint.
- **Recurring deposit series:** the hint is never shown, because series members are created by the API with different dates.
- **`thisMonth` still loading or offline:** no hint (it fails open). The deposit itself follows the normal offline error.
- **`Desfazer` delete fails:** `toast.error("Não foi possível desfazer. Exclua pela lista.")`.
- **Third identical deposit:** same hint again. There is no counter.

### Copy (pt-BR)
- `Guardado de novo: R$ 50,00 em Viagem hoje.` Action: `Desfazer`
- Undone: `Depósito desfeito`
- Error: `Não foi possível desfazer. Exclua pela lista.`

### Acceptance criteria
- Unit (`isLikelyDuplicate`): true for same category, date and amount with a different id. False when any of the three differs, and false when the only match is the created entry itself.
- Unit (`transaction-sheet`): a second same-day, same-amount deposit shows the toast with `Desfazer`. Clicking it calls delete with the new id. A first deposit shows `Lançado` with no action.
- E2E: deposit twice R$ 50 into a cofrinho, then `Desfazer` → the cofrinho balance shows one R$ 50 deposit.

### Low-end notes
One array scan over the month's entries, which are already in the cache. No new request.

### Out of scope
Duplicate detection for normal expenses, cross-device duplicates and app parity.

---

## SOLM-41 (app) Bill-due reminders: local notifications, contextual permission

### Decision
Use **local scheduled notifications through `expo-notifications`**, with no server push, no push token and no API change. Add the `expo-notifications` dependency and its config plugin, which requires a new dev-client or EAS build.

**When to ask:**
1. Never at launch.
2. After the user saves their **first conta fixa or card** (bills or cards create success), show a bottom sheet pre-prompt: `Quer um lembrete na véspera?` with `Ativar lembretes` and `Agora não`.
3. Only `Ativar lembretes` creates the Android channel and calls `requestPermissionsAsync()`. On Android 13+, creating the first channel triggers the OS prompt (expo docs), so **no channel may be created before consent**.
4. `Agora não` stores `remindersAskedAt`. The pre-prompt may appear once more, after 30 days, on the next bill save. After that, never again; the only way in is Ajustes.

**What and when:**
- One notification at **09:00 local on the day before each due date** for unpaid contas fixas and card faturas.
- Bills due the same day are **grouped into one** notification.
- **Cap: at most 1 reminder per day.**
- No overdue nagging and no repeat.

**Scheduling:**
- A pure `planReminders(bills, paidThisMonth, today, timing)` returns at most 31 dated items covering the next 31 days. That stays under iOS's 64 pending-notification cap, which is an Apple-documented limit not re-verified here.
- On app foreground, and after any bill or card create, edit, delete or pay mutation, call `cancelAllScheduledNotificationsAsync()` and then schedule each item with a `DATE` trigger.
- This idempotent re-plan on every open also recovers from reboots and OEM battery killers dropping alarms. People open the app daily, so it is re-planned often.

**Opt-out:** Ajustes › new section `Lembretes` with:
- a switch `Lembrar contas a vencer`
- timing chips `Na véspera` (default) / `No dia`, both at 09:00

Turning it off cancels everything. If the OS permission was denied, the switch row shows `Ative as notificações do Soldi nas configurações do celular` and a button `Abrir configurações` (`Linking.openSettings()`).

**Tap on a notification:**
- A single bill opens `/bills/[id]/pay`.
- A group opens `/bills`.
- A card fatura opens `/cards/[id]`.

**Privacy:** the content stays on the device. The Android channel `contas` uses importance DEFAULT and lock-screen visibility PRIVATE, so the OS setting hides amounts on the lock screen.

**API needs: none.** It reuses the bills, cards and month queries the app already makes for Mês "Contas do mês", including the paid status. Preferences (`enabled`, `timing`, `askedAt`) live in device storage (`expo-secure-store` is already installed; plain storage is fine because nothing here is a secret).

### Why
Local beats server push for this case:
- There is no FCM or APNs credential, device-token table, cron job or server cost.
- Bill names and amounts never transit Google or Apple push servers.
- It works offline.
- Push reliability on Android battery savers is no better than AlarmManager for a once-a-day, non-urgent reminder. A drift of minutes is harmless.

Server push is only needed for cross-device or server-originated events, and none exist here.

Contextual permission priming means asking in context, after the value is shown, and not at launch. Android's notification-permission guidance and Apple HIG's "Requesting permission" both recommend it. Asking right after a bill is saved ties the request to its value, and both platforms advise against asking repeatedly.

Day-before at 09:00 leaves time to pay boletos and PIX on or before the due date. Brazilian banking apps commonly remind about faturas before they are due (not re-verified for this spec). A daily cap and no overdue nagging serve the daily-habit, no-nagging goal.

### Taps
| Flow | Today | After |
|---|---|---|
| Enable reminders | not possible | 2 (Ativar lembretes → OS Permitir), shown once in the bill flow |
| Turn off | n/a | 2 (Ajustes → Lembretes switch) |

### Behaviour and edge cases
- **Bill already paid this month:** not scheduled. Paying it cancels and re-plans.
- **Due day 31 in a 30-day month:** same clamping rule the app uses for the month's bills (`firstMonth`/`installmentOf` logic, mirrored in the domain).
- **Paused or inactive bill:** skipped.
- **Card with an empty fatura:** skipped.
- **Timezone change:** re-planned on the next foreground.
- **Permission revoked in OS settings:** the scheduled items fail silently. On the next foreground, `getPermissionsAsync()` reports denied, so the Ajustes switch shows the denied state.
- **Sign out:** `cancelAllScheduledNotificationsAsync()`.
- **Delete account:** same.

### Copy (pt-BR)
- Pre-prompt title: `Quer um lembrete na véspera?`
- Pre-prompt body: `Avisamos às 9h do dia anterior ao vencimento. Nada sai do seu celular.`
- Pre-prompt buttons: `Ativar lembretes` / `Agora não`
- Single, title: `Amanhã vence: Aluguel`. Body: `R$ 1.500,00 · Toque para pagar`
- Single, `No dia` timing, title: `Hoje vence: Aluguel`
- Grouped, title: `Amanhã vencem 3 contas`. Body: `R$ 2.130,00 no total · Toque para ver`
- Card, title: `Amanhã vence a fatura do Nubank`. Body: `R$ 842,10 · Toque para ver`
- Ajustes section `Lembretes`:
  - switch `Lembrar contas a vencer`
  - chips `Na véspera` / `No dia`
  - denied state `Ative as notificações do Soldi nas configurações do celular` + `Abrir configurações`
- Android channel name: `Contas a vencer`

### Acceptance criteria
- Unit (`planReminders`):
  - skips paid, paused and empty-fatura bills
  - groups same-day bills into one item
  - never returns two items on the same date
  - returns ≤ 31 items
  - `Na véspera` dates = due − 1 day at 09:00 local, and `No dia` = due day at 09:00
  - a due date before `today + 1` is skipped
- Unit (pre-prompt): not shown at launch, shown after the first bill save, not shown again within 30 days after `Agora não`, never shown a third time.
- Unit: no `setNotificationChannelAsync` call happens before `Ativar lembretes`. This is mocked, and it is the Android 13 guard.
- Unit (Ajustes): switch off → `cancelAllScheduledNotificationsAsync` is called. Denied permission → the `Abrir configurações` row renders.
- Device pass, one per platform, 15 min each: schedule with a test date 2 minutes ahead, background the app, the notification arrives, and tapping it opens the pay screen.

### Low-end notes
Scheduling runs only on foreground and after mutations: at most 31 native calls, deferred with `InteractionManager.runAfterInteractions` so it never competes with first render. No background task and no polling.

### Out of scope
Server push, email reminders, overdue reminders, reminders for cofrinho goals, and web notifications.
