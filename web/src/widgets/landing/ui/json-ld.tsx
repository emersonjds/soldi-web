import { APP_CONFIG } from "@/config/app-config";

import { FAQ_ITEMS } from "../model/faq-items";
import { LANDING_IMAGE, LANDING_TITLE } from "../model/seo";

const SITE_URL = `${APP_CONFIG.url}/`;
const ORGANIZATION = { "@id": `${SITE_URL}#organization` };
const WEBSITE = { "@id": `${SITE_URL}#website` };
const LANGUAGE = "pt-BR";

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      ...ORGANIZATION,
      name: APP_CONFIG.name,
      url: SITE_URL,
      logo: `${APP_CONFIG.url}/apple-icon.png`,
    },
    {
      "@type": "WebSite",
      ...WEBSITE,
      url: SITE_URL,
      name: APP_CONFIG.name,
      inLanguage: LANGUAGE,
      publisher: ORGANIZATION,
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}#webpage`,
      url: SITE_URL,
      name: LANDING_TITLE,
      description: APP_CONFIG.meta.description,
      inLanguage: LANGUAGE,
      isPartOf: WEBSITE,
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: `${APP_CONFIG.url}${LANDING_IMAGE.url}`,
        width: LANDING_IMAGE.width,
        height: LANDING_IMAGE.height,
      },
    },
    {
      "@type": "SoftwareApplication",
      name: APP_CONFIG.name,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, iOS, Android",
      inLanguage: LANGUAGE,
      url: SITE_URL,
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
      publisher: ORGANIZATION,
    },
    {
      "@type": "FAQPage",
      inLanguage: LANGUAGE,
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
};

/** A data block: browsers never execute it, so the CSP script-src does not apply. `<` is escaped so no text can close the tag. */
export const JsonLd = () => (
  <script
    type="application/ld+json"
    // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD built from constants
    dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c") }}
  />
);
