import type { MetadataRoute } from "next";

import { APP_CONFIG } from "@/config/app-config";

export const dynamic = "force-static";

const sitemap = (): MetadataRoute.Sitemap => [
  { url: `${APP_CONFIG.url}/`, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
  { url: `${APP_CONFIG.url}/criar-conta`, changeFrequency: "monthly", priority: 0.5 },
  { url: `${APP_CONFIG.url}/entrar`, changeFrequency: "monthly", priority: 0.5 },
  { url: `${APP_CONFIG.url}/privacidade`, changeFrequency: "yearly", priority: 0.3 },
  { url: `${APP_CONFIG.url}/termos`, changeFrequency: "yearly", priority: 0.3 },
];

export default sitemap;
