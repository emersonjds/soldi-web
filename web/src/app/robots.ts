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

const robots = (): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/", disallow: APP_ROUTES },
  sitemap: `${APP_CONFIG.url}/sitemap.xml`,
  host: APP_CONFIG.url,
});

export default robots;
