import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { LandingPage } from "@/widgets/landing";

const TITLE = "Soldi: seu mês no verde";
const OG_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: TITLE };

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: APP_CONFIG.meta.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: APP_CONFIG.name,
    title: TITLE,
    description: APP_CONFIG.meta.description,
    url: "/",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: APP_CONFIG.meta.description, images: [OG_IMAGE] },
  robots: { index: true, follow: true },
};

const RootPage = () => <LandingPage />;

export default RootPage;
