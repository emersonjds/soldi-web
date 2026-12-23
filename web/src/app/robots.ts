import type { MetadataRoute } from "next";

import { APP_CONFIG } from "@/config/app-config";

export const dynamic = "force-static";

/** The `(app)` routes: signed-in pages that must stay out of search results. */
const APP_ROUTES = [
  "/mes",
  "/onboarding",
  "/tour",
  "/ajustes",
  "/economia",
  "/meu-ano",
  "/para-onde-vai",
  "/posso-comprar",
];

const PUBLIC_PATHS = ["/", "/llms.txt", "/llms-full.txt", "/criar-conta", "/entrar", "/privacidade", "/termos"];

/** A crawler that matches a named group ignores `*`, so the named group repeats the same rules. */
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

const robots = (): MetadataRoute.Robots => ({
  rules: [
    { userAgent: "*", allow: PUBLIC_PATHS, disallow: APP_ROUTES },
    { userAgent: SEARCH_AND_AI_CRAWLERS, allow: PUBLIC_PATHS, disallow: APP_ROUTES },
  ],
  sitemap: `${APP_CONFIG.url}/sitemap.xml`,
  host: APP_CONFIG.url,
});

export default robots;
