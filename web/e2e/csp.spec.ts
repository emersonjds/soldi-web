import { type APIRequestContext, expect } from "@playwright/test";

import { requireServer, test } from "./server";

/** The policy is a Caddy header (scripts/csp-hashes.mjs) that `next dev` never sends: skipped locally, failed in CI. */
const requirePolicy = async (request: APIRequestContext) => {
  const page = await request.get("/entrar");
  if (page.headers()["content-security-policy"]) return;
  const message = "No Content-Security-Policy header on /entrar; serve the web image (Caddy) to run this flow.";
  if (process.env.CI) throw new Error(message);
  test.skip(true, message);
};

test("pages and the API docs render without Content Security Policy violations (SOL-134)", async ({
  page,
  request,
}) => {
  await requirePolicy(request);
  await requireServer(request);
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) violations.push(message.text());
  });
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-csp-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  await api.post("/api/me/tour-seen");

  for (const path of ["/", "/entrar", "/mes", "/ajustes/categorias", "/para-onde-vai"]) {
    await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible();
  }
  await page.goto("/api/docs/");
  await expect(page.getByText("Soldi").first()).toBeVisible();

  expect(violations).toEqual([]);
});

test("the policy blocks every host but this one when no Sentry address is configured (SOL-134, SOL-275)", async ({
  page,
  request,
}) => {
  await requirePolicy(request);
  await requireServer(request);
  await page.route("https://**/api/1/envelope/", (route) =>
    route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, body: "{}" }),
  );
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) violations.push(message.text());
  });
  const entrar = await page.goto("/entrar");
  expect(entrar?.headers()["content-security-policy"]).toContain("base-uri 'none'");
  expect(entrar?.headers()["cross-origin-opener-policy"]).toBe("same-origin");

  const reach = (url: string) =>
    page.evaluate(
      (target) =>
        fetch(target, { method: "POST", body: "{}" }).then(
          () => "sent",
          () => "blocked",
        ),
      url,
    );

  expect(await reach("/api/health")).toBe("sent");
  expect(await reach("https://o1.ingest.us.sentry.io/api/1/envelope/")).toBe("blocked");
  expect(await reach("https://attacker.example/api/1/envelope/")).toBe("blocked");
  await expect.poll(() => violations.join()).toContain("attacker.example");
});
