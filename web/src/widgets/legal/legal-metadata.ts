import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { LANDING_IMAGE } from "@/widgets/landing";

export const legalMetadata = (name: string, description: string, path: string): Metadata => {
  const title = `${name} | ${APP_CONFIG.name}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: APP_CONFIG.name,
      title,
      description,
      url: path,
      images: [LANDING_IMAGE],
    },
    robots: { index: true, follow: true },
  };
};
