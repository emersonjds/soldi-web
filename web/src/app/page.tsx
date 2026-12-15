import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { LANDING_IMAGE, LANDING_TITLE, LandingPage } from "@/widgets/landing";

const { description } = APP_CONFIG.meta;

export const siteVerification = (
  google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
): NonNullable<Metadata["verification"]> => ({
  ...(google ? { google } : {}),
  ...(bing ? { other: { "msvalidate.01": bing } } : {}),
});

export const metadata: Metadata = {
  title: { absolute: LANDING_TITLE },
  description,
  applicationName: APP_CONFIG.name,
  authors: [{ name: APP_CONFIG.name, url: APP_CONFIG.url }],
  creator: APP_CONFIG.name,
  category: "finance",
  formatDetection: { telephone: false },
  alternates: { canonical: "/", languages: { "pt-BR": "/" } },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: APP_CONFIG.name,
    title: LANDING_TITLE,
    description,
    url: "/",
    images: [LANDING_IMAGE],
  },
  twitter: { card: "summary_large_image", title: LANDING_TITLE, description, images: [LANDING_IMAGE] },
  robots: { index: true, follow: true },
  verification: siteVerification(),
};

const RootPage = () => <LandingPage />;

export default RootPage;
