import { describe, expect, it } from "vitest";

import robots from "./robots";

const SEARCH_AND_AI_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  "DuckDuckBot",
];
const PUBLIC_PATHS = ["/", "/llms.txt", "/llms-full.txt", "/criar-conta", "/entrar", "/privacidade", "/termos"];
const APP_PATHS = ["/mes", "/onboarding", "/ajustes", "/tour", "/economia", "/meu-ano", "/para-onde-vai"];

const rulesOf = () => {
  const { rules } = robots();
  return Array.isArray(rules) ? rules : [rules];
};

describe("robots.txt", () => {
  it("lets every crawler into the public pages and llms.txt and keeps it out of the app", () => {
    const everyone = rulesOf().find((rule) => rule.userAgent === "*");

    expect(everyone?.allow).toEqual(PUBLIC_PATHS);
    expect(everyone?.disallow).toEqual(expect.arrayContaining(APP_PATHS));
  });

  it("names each search and AI crawler, with the same public pages allowed and the app disallowed", () => {
    const named = rulesOf().find((rule) => Array.isArray(rule.userAgent));

    expect(named?.userAgent).toEqual(SEARCH_AND_AI_CRAWLERS);
    expect(named?.allow).toEqual(PUBLIC_PATHS);
    expect(named?.disallow).toEqual(expect.arrayContaining(APP_PATHS));
  });

  it("points at the sitemap on the canonical host", () => {
    const { sitemap, host } = robots();

    expect(sitemap).toBe("https://getsoldi.app/sitemap.xml");
    expect(host).toBe("https://getsoldi.app");
  });
});
