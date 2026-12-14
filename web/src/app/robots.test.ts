import { describe, expect, it } from "vitest";

import robots from "./robots";

describe("robots.txt", () => {
  it("lets crawlers in on the landing page, keeps them out of the app and points at the sitemap", () => {
    const { rules, sitemap, host } = robots();

    expect(rules).toMatchObject({ userAgent: "*", allow: "/" });
    expect(rules).toHaveProperty("disallow", expect.arrayContaining(["/mes", "/onboarding", "/ajustes", "/tour"]));
    expect(sitemap).toBe("https://getsoldi.app/sitemap.xml");
    expect(host).toBe("https://getsoldi.app");
  });
});
