import type { MetadataRoute } from "next";

import { APP_CONFIG } from "@/config/app-config";

export const dynamic = "force-static";

const manifest = (): MetadataRoute.Manifest => ({
  name: APP_CONFIG.name,
  short_name: APP_CONFIG.name,
  description: APP_CONFIG.meta.description,
  lang: "pt-BR",
  start_url: "/",
  display: "standalone",
  theme_color: "#357a6d",
  background_color: "#ffffff",
  icons: [
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  ],
});

export default manifest;
