import { describe, expect, it } from "vitest";

import packageJson from "../../../package.json";
import { GET } from "./route";

describe("/version.json", () => {
  it("serves the web release version, which the production smoke waits for", async () => {
    const response = GET();
    expect(await response.json()).toEqual({ version: packageJson.version });
  });
});
