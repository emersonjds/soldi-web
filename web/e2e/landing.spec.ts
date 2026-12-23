import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

test("the landing page is the prerendered root, with the sign-up CTAs even without JavaScript (SOL-249)", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Soldi: controle financeiro pessoal grátis e sem anúncios");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seu mês no verde.");
  expect(await response?.text()).toContain("Começar grátis");
  await context.close();
});

test("every CTA leads to sign-up or sign-in and the page stays on / (SOL-249)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  for (const link of await page.getByRole("link", { name: "Começar grátis" }).all()) {
    await expect(link).toHaveAttribute("href", "/criar-conta");
  }
  for (const link of await page.getByRole("link", { name: "Entrar", exact: true }).all()) {
    await expect(link).toHaveAttribute("href", "/entrar");
  }
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(4);
  await expect(page).toHaveURL(/\/$/);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`nothing clips and nothing scrolls sideways at ${width}, with motion on (SOL-249)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const heroCard = page.locator("#topo figure");
    await heroCard.scrollIntoViewIfNeeded();
    await expect(heroCard.getByText("R$ 1.248,90", { exact: true }).first()).toBeVisible();
    await expect(heroCard.locator(".thermo-fill")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 0));

    await expectNoClipped(page);
  });
}

test("a palette picked in the app never reaches the landing (SOL-249)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("soldi-palette", "violeta"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await expect(page.locator("html")).not.toHaveAttribute("data-palette");
  const hero = page.locator("#topo");
  expect(await hero.evaluate((section) => getComputedStyle(section).backgroundColor)).toBe("rgb(255, 255, 255)");
  const [text, background] = await hero
    .getByRole("link", { name: "Entrar", exact: true })
    .evaluate((link) => [getComputedStyle(link).color, getComputedStyle(link).backgroundColor]);
  expect(text).not.toBe(background);
  await expect(hero.locator("figure").getByText("R$ 1.248,90", { exact: true }).first()).toBeVisible();
});

test("every link and button in view at 375 is at least 44 px tall (SOL-249)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");

  const heights = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .filter(
        (element) =>
          element.checkVisibility() &&
          !element.classList.contains("sr-only") &&
          element.getBoundingClientRect().top < window.innerHeight,
      )
      .map((element) => ({ name: element.textContent?.trim(), height: element.getBoundingClientRect().height })),
  );
  expect(heights.length).toBeGreaterThan(0);
  expect(heights.filter(({ height }) => height < 44)).toEqual([]);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`the footer fits ${width} with nothing clipped and every link 44 px tall (SOL-249)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    await expectNoClipped(page);
    const layout = await footer.evaluate((element) => ({
      right: element.getBoundingClientRect().right,
      scrollWidth: document.documentElement.scrollWidth,
      shortLinks: [...element.querySelectorAll("a")]
        .filter((link) => link.getBoundingClientRect().height < 44)
        .map((link) => link.textContent?.trim()),
    }));
    expect(layout.right).toBeLessThanOrEqual(width);
    expect(layout.scrollWidth).toBeLessThanOrEqual(width);
    expect(layout.shortLinks).toEqual([]);
  });
}

test("with reduced motion the headline and CTAs show at once, with nothing moving (SOL-249)", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const heading = page.getByRole("heading", { level: 1 });
  const cta = page.getByRole("link", { name: "Começar grátis" }).first();
  expect(await heading.isVisible()).toBe(true);
  expect(await cta.isVisible()).toBe(true);
  const running = await page.evaluate(
    () => document.getAnimations().filter((animation) => animation.playState === "running").length,
  );
  expect(running).toBe(0);
  await expect(heading).toHaveCSS("opacity", "1");
  await expect(page.locator("#topo .word-up").first()).toHaveCSS("transform", "none");
  await context.close();
});

test("robots.txt and sitemap.xml answer with the canonical host (SOL-249)", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain("Sitemap: https://getsoldi.app/sitemap.xml");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  expect(await sitemap.text()).toContain("<loc>https://getsoldi.app/</loc>");
});

test("an anonymous visit never asks for the session and logs no console error or warning (SOL-260, SOL-261)", async ({
  page,
}) => {
  const sessionRequests: string[] = [];
  const consoleProblems: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/me") sessionRequests.push(request.url());
  });
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") consoleProblems.push(message.text());
  });
  page.on("pageerror", (error) => consoleProblems.push(error.message));

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.mouse.wheel(0, 4000);
  await page.waitForLoadState("networkidle");

  expect(sessionRequests).toEqual([]);
  expect(consoleProblems).toEqual([]);
});

test("a signed-in visitor gets Abrir o Soldi in place, with no redirect (SOL-249)", async ({ page, request }) => {
  await requireServer(request);
  await page.request.post("/api/auth/sign-up", {
    data: { email: `e2e-landing-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await page.request.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  // The browser-side sign-in leaves this marker; page.request does not run the app (SOL-260).
  await page.addInitScript(() => localStorage.setItem("soldi-signed-in", "1"));

  await page.goto("/");

  await expect(page.getByRole("link", { name: "Abrir o Soldi" }).first()).toHaveAttribute("href", "/mes");
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("the header anchors scroll to features and FAQ, and the FAQ opens (SOL-249)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Principal" });

  for (const [label, heading] of [
    ["Recursos", "Tudo para o seu dinheiro, em um lugar"],
    ["Perguntas", "Perguntas frequentes"],
  ]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeInViewport();
  }
  await expect(page.getByRole("heading", { level: 2, name: "Comece o mês no verde." })).toBeAttached();

  const answer = page.getByText("Nada de acesso ao seu banco.", { exact: false });
  await expect(answer).toBeHidden();
  await page.getByRole("heading", { level: 3, name: "O Soldi conecta na minha conta do banco?" }).click();
  await expect(answer).toBeVisible();
});

test("the page has no GitHub link and no open source claim, and its footer links both legal pages (SOL-249, SOL-251)", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
  await expect(page.getByText(/código aberto/i)).toHaveCount(0);
  await expect(page.locator("#codigo-aberto")).toHaveCount(0);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Privacidade" })).toHaveAttribute("href", "/privacidade");
  await expect(footer.getByRole("link", { name: "Termos" })).toHaveAttribute("href", "/termos");
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd ?? "{}")["@graph"]).toHaveLength(5);
  expect(jsonLd).not.toMatch(/github|código aberto|open source|licen/i);
});

test("the JSON-LD graph parses and carries every schema.org type (SOL-262)", async ({ page }) => {
  await page.goto("/");

  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  const graph: Array<{ "@type": string }> = JSON.parse(jsonLd ?? "{}")["@graph"];
  expect(graph.map((node) => node["@type"])).toEqual([
    "Organization",
    "WebSite",
    "WebPage",
    "SoftwareApplication",
    "FAQPage",
  ]);
});

test("llms.txt answers in plain text and robots.txt names the AI crawlers (SOL-262)", async ({ request }) => {
  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(llms.headers()["content-type"]).toMatch(/text\/(plain|markdown)/);
  expect(await llms.text()).toMatch(/^# Soldi\n/);

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-Agent: GPTBot");
  expect(robots).toContain("User-Agent: ClaudeBot");
});

test("the dot map of Brazil loads on a desktop with motion on, and never on the phone or under reduced motion (SOL-249)", async ({
  page,
}) => {
  const canvas = page.locator("#mapa canvas");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(canvas).toHaveCount(1);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(canvas).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(canvas).toHaveCount(0);
});

for (const width of [375, 1024, 1440, 2560]) {
  test(`the map section shows its title and eighteen chips, none over the text or each other, at ${width} (SOL-268)`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const section = page.locator("#mapa");
    await section.scrollIntoViewIfNeeded();
    await expect(section.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(section.locator("[data-chip-cloud] li")).toHaveCount(18);

    const boxes = await section.evaluate((element) =>
      [...element.querySelectorAll("[data-map-copy], [data-chip-cloud] li")].map((item) => {
        const { left, right, top, bottom } = item.getBoundingClientRect();
        return { left, right, top, bottom };
      }),
    );
    const overlapping = boxes.flatMap((box, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (other) =>
            box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom,
        )
        .map(() => index),
    );
    expect(overlapping).toEqual([]);
    await expectNoClipped(page);
  });
}

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const axeViolations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(" ")).join(", ")}`);
};

const settleWholePage = async (page: Page) => {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator("#topo figure").getByText("R$ 1.248,90", { exact: true }).first()).toBeVisible();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          !(animation.timeline instanceof DocumentTimeline) ||
          animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY,
      ),
  );
};

for (const width of [375, 1440]) {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`axe finds no WCAG 2.2 AA violation at ${width} with reduced motion ${reducedMotion} (SOL-263)`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await settleWholePage(page);

      expect(await axeViolations(page)).toEqual([]);
    });
  }
}

test("the skip link comes first and every header and hero control shows a focus ring when tabbed (SOL-263)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const visited: string[] = [];
  const unringed: string[] = [];

  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement) || element === document.body) return null;
      const style = getComputedStyle(element);
      return {
        name: (element.getAttribute("aria-label") ?? element.textContent ?? "").trim(),
        inHeaderOrHero: element.closest("header, #topo") !== null || element.matches("a[href='#conteudo']"),
        ring: style.outlineStyle === "solid" && Number.parseFloat(style.outlineWidth) >= 2,
      };
    });
    if (!focus?.inHeaderOrHero) break;
    visited.push(focus.name);
    if (!focus.ring) unringed.push(focus.name);
  }

  expect(visited[0]).toBe("Pular para o conteúdo");
  expect(visited.length).toBeGreaterThan(3);
  expect(unringed).toEqual([]);
});

test("the skip link moves focus to the main content (SOL-263)", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/#conteudo$/);
  expect(await page.evaluate(() => document.activeElement?.closest("main") !== null)).toBe(true);
});

test("the marquee pauses on focus within and its copy track is hidden from assistive tech (SOL-263)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const marquee = page.locator(".marquee");
  await expect(marquee.locator("[aria-hidden=true][inert]")).toHaveCount(3);

  const playStates = await marquee.evaluate((element) => {
    element.setAttribute("tabindex", "-1");
    if (element instanceof HTMLElement) element.focus();
    return element.getAnimations({ subtree: true }).map((animation) => animation.playState);
  });
  expect(playStates.length).toBeGreaterThan(0);
  expect(playStates.every((state) => state === "paused")).toBe(true);
});

test("the count-up gives assistive tech the final value only (SOL-263)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const card = page.locator("#topo figure");
  await expect(card.getByText("Exemplo: o mês fecha com R$ 1.248,90 no verde.", { exact: true })).toHaveCount(1);
  expect(await card.locator("[aria-hidden=true]").getByText(/R\$/).count()).toBeGreaterThan(0);
  const exposedAmounts = await card.evaluate((figure) =>
    [...figure.querySelectorAll("*")]
      .filter((element) => element.children.length === 0 && /\d/.test(element.textContent ?? ""))
      .filter((element) => element.closest("[aria-hidden=true]") === null)
      .map((element) => element.textContent?.trim()),
  );
  expect(exposedAmounts.filter((text) => text?.includes("R$") && !text.includes("1.248,90"))).toEqual([]);
});

test("at 375 with text at 200 % nothing scrolls sideways (SOL-263)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  const cutOff = await page.evaluate(() =>
    [...document.querySelectorAll("main *, header *, footer *")]
      .filter((element) => !element.closest("[aria-hidden=true]") && element.getBoundingClientRect().right > 376)
      .map((element) => (element.textContent ?? "").trim().slice(0, 30)),
  );
  expect(cutOff).toEqual([]);
});

test("with prefers-contrast more the page still passes axe (SOL-263)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await settleWholePage(page);

  expect(await axeViolations(page)).toEqual([]);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`the six feature screens load and nothing clips at ${width} (SOL-264)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const screens = page.locator("#recursos picture img");
    await expect(screens).toHaveCount(6);

    for (const screen of await screens.all()) {
      await screen.scrollIntoViewIfNeeded();
      await expect.poll(() => screen.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    }
    await expectNoClipped(page);
  });
}

test("the category marquee leaves no empty gap on a 4K screen at any point of the loop (SOL-266)", async ({ page }) => {
  await page.setViewportSize({ width: 3840, height: 900 });
  await page.goto("/");

  const worstGap = await page.locator(".marquee").evaluate((marquee) => {
    const tracks = [...marquee.querySelectorAll<HTMLElement>(".marquee-track")];
    let worst = 0;
    for (let sample = 0; sample <= 24; sample++) {
      for (const track of tracks) {
        for (const animation of track.getAnimations()) {
          animation.currentTime = (Number(animation.effect?.getTiming().duration) * sample) / 24 - 1;
        }
      }
      const filledTo = Math.max(...tracks.map((track) => track.getBoundingClientRect().right));
      worst = Math.max(worst, marquee.getBoundingClientRect().right - filledTo);
    }
    return worst;
  });

  expect(worstGap).toBeLessThanOrEqual(0);
});
