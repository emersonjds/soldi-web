import { type APIRequestContext, test as base } from "@playwright/test";

const API = process.env.E2E_API_URL ?? process.env.E2E_BASE_URL ?? "http://localhost:8080";
const E2E_TODAY = process.env.E2E_TODAY;

/** Today's `YYYY-MM-DD` in the server's São Paulo calendar: `E2E_TODAY` when set, else the real day (SOL-187). */
export const today = () =>
  E2E_TODAY ?? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/**
 * Every page's `Date` sits at noon São Paulo of `E2E_TODAY`, the day the test-clock server reads (SOL-187).
 * Mês's one-time Lista ou tabela explanation (SOL-271) counts as seen unless a flow sets `viewsIntroSeen: false`,
 * and its thank-you message (SOL-308) unless a flow sets `thankYouSeen: false`.
 */
export const test = base.extend<{ viewsIntroSeen: boolean; thankYouSeen: boolean }>({
  viewsIntroSeen: [true, { option: true }],
  thankYouSeen: [true, { option: true }],
  context: async ({ context, viewsIntroSeen, thankYouSeen }, use) => {
    if (E2E_TODAY) await context.clock.setFixedTime(new Date(`${E2E_TODAY}T12:00:00-03:00`));
    if (viewsIntroSeen) await context.addInitScript(() => localStorage.setItem("soldi-ledger-views-intro", "1"));
    if (thankYouSeen) await context.addInitScript(() => localStorage.setItem("soldi-thank-you-2027", "1"));
    await use(context);
  },
});

/** Skips the flow when no Soldi server answers locally; in CI a missing server fails it. */
export const requireServer = async (request: APIRequestContext) => {
  const health = await request.get(`${API}/api/health`).catch(() => null);
  if (health?.ok()) return;
  const message = `Soldi server unreachable at ${API}/api/health; start it to run this flow.`;
  if (process.env.CI) throw new Error(message);
  test.skip(true, message);
};
