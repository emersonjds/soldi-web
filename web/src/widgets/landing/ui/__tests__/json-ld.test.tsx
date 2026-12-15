import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FAQ_ITEMS } from "../../model/faq-items";
import { JsonLd } from "../json-ld";

type Node = Record<string, unknown> & { "@type": string; "@id"?: string };

const graph = (): Node[] => {
  const markup = renderToStaticMarkup(<JsonLd />);
  const json = markup.replace(/^<script type="application\/ld\+json">/, "").replace(/<\/script>$/, "");
  return JSON.parse(json)["@graph"];
};

const nodeOf = (type: string) => {
  const node = graph().find((candidate) => candidate["@type"] === type);
  if (!node) throw new Error(`no ${type} in the graph`);
  return node;
};

describe("JSON-LD", () => {
  it("describes the site as one graph of Organization, WebSite, WebPage, SoftwareApplication and FAQPage", () => {
    expect(graph().map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "WebPage",
      "SoftwareApplication",
      "FAQPage",
    ]);
  });

  it("names the organization with an absolute logo and links the site, page and app back to it", () => {
    const organization = nodeOf("Organization");

    expect(organization).toMatchObject({ name: "Soldi", url: "https://getsoldi.app/" });
    expect(organization.logo).toMatch(/^https:\/\/getsoldi\.app\/.+\.png$/);
    expect(nodeOf("WebSite")).toMatchObject({
      url: "https://getsoldi.app/",
      inLanguage: "pt-BR",
      publisher: { "@id": organization["@id"] },
    });
    expect(nodeOf("WebPage")).toMatchObject({
      url: "https://getsoldi.app/",
      inLanguage: "pt-BR",
      isPartOf: { "@id": nodeOf("WebSite")["@id"] },
      primaryImageOfPage: { "@type": "ImageObject", url: "https://getsoldi.app/og.png" },
    });
    expect(nodeOf("SoftwareApplication").publisher).toEqual({ "@id": organization["@id"] });
  });

  it("gives the page the same title and description as its metadata", () => {
    expect(nodeOf("WebPage")).toMatchObject({
      name: "Soldi: controle financeiro pessoal grátis e sem anúncios",
      description: expect.stringContaining("planejamento do mês"),
    });
  });

  it("lists the app as a free finance app on web, iOS and Android", () => {
    expect(nodeOf("SoftwareApplication")).toMatchObject({
      name: "Soldi",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, iOS, Android",
      inLanguage: "pt-BR",
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
    });
  });

  it("answers every FAQ item", () => {
    expect(nodeOf("FAQPage").mainEntity).toEqual(
      FAQ_ITEMS.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    );
  });

  it("escapes < so no text can close the script tag", () => {
    expect(renderToStaticMarkup(<JsonLd />).match(/</g)).toHaveLength(2);
  });
});
