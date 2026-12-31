import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import AppLayout from "./(site)/(app)/layout";
import SiteLayout from "./(site)/layout";
import RootLayout, { viewport } from "./layout";
import RootPage from "./page";
import { readFileSync } from "node:fs";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "font-inter" }),
  Nunito: () => ({ variable: "font-nunito" }),
}));
vi.mock("next/navigation", () => import("@/test/next-navigation"));
vi.mock("@/components/ui/sonner", () => ({
  Toaster: (props: object) => <output data-props={JSON.stringify(props)} />,
}));

const stylesheet = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("tab bar space", () => {
  it("lifts toasts above the mobile tab bar by the preset's --tabbar-space, safe area included", () => {
    const markup = renderToStaticMarkup(<SiteLayout>conteúdo</SiteLayout>);

    expect(markup).toContain("var(--tabbar-space)");
    expect(stylesheet("../styles/presets/soldi.css")).toMatch(
      /--tabbar-space: calc\([^;]*env\(safe-area-inset-bottom\)\);/,
    );
  });
});

describe("phones with a home indicator", () => {
  it("draws under the safe areas, so env(safe-area-inset-bottom) reports the home indicator", () => {
    expect(viewport).toMatchObject({ viewportFit: "cover" });
  });

  it("lifts toasts above the tab bar up to 1023px too, where sonner leaves its mobile offset at 600px", () => {
    const markup = renderToStaticMarkup(<SiteLayout>conteúdo</SiteLayout>);

    expect(markup).toContain("&quot;offset&quot;:{&quot;bottom&quot;:&quot;var(--toast-bottom)&quot;}");
    const preset = stylesheet("../styles/presets/soldi.css");
    expect(preset).toMatch(/--toast-bottom: var\(--tabbar-space\);/);
    expect(preset).toMatch(
      /@media \(width >= 64rem\) \{\s*:root\[data-theme-preset="soldi"\] \{\s*--toast-bottom: 24px;/,
    );
  });
});

describe("theme", () => {
  it("renders <html> on the Soldi preset with no theme class of its own", () => {
    const markup = renderToStaticMarkup(<RootLayout>conteúdo</RootLayout>);

    expect(markup).toContain('data-theme-preset="soldi"');
    expect(markup).toMatch(/<html(?![^>]*class=)[^>]*>/);
  });

  it("loads Inter for text and Nunito for the wordmark on <body>", () => {
    const markup = renderToStaticMarkup(<RootLayout>conteúdo</RootLayout>);

    expect(markup).toMatch(/<body class="[^"]*font-inter font-nunito/);
    expect(stylesheet("./globals.css")).toContain("--font-wordmark: var(--font-nunito);");
  });

  it("ships the theme script before the pages of the app (SOL-289)", () => {
    const markup = renderToStaticMarkup(
      <SiteLayout>
        <AppLayout>conteúdo</AppLayout>
      </SiteLayout>,
    );

    expect(markup).toMatch(/^<script>[^<]*soldi:theme/);
  });

  it("ships no theme script on the landing (SOL-289)", () => {
    const markup = renderToStaticMarkup(
      <RootLayout>
        <RootPage />
      </RootLayout>,
    );

    expect(markup).toContain("<h1");
    expect(markup).not.toContain("soldi:theme");
    expect(markup).not.toContain("prefers-color-scheme");
  });
});
