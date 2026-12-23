import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacidadePage, { metadata as privacyMetadata } from "./privacidade/page";
import TermosPage, { metadata as termsMetadata } from "./termos/page";

describe.each([
  { path: "/privacidade", Page: PrivacidadePage, metadata: privacyMetadata, title: "Política de Privacidade" },
  { path: "/termos", Page: TermosPage, metadata: termsMetadata, title: "Termos de Uso" },
])("$path", ({ path, Page, metadata, title }) => {
  it("is an indexable page with its own title and canonical address", () => {
    render(<Page />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    expect(metadata).toMatchObject({
      title: `${title} | Soldi`,
      alternates: { canonical: path },
      openGraph: { title: `${title} | Soldi`, url: path, locale: "pt_BR" },
      robots: { index: true, follow: true },
    });
    expect(String(metadata.description).length).toBeLessThanOrEqual(155);
  });
});
