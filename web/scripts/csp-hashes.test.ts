import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "soldi-csp-"));
  writeFileSync(join(folder, "index.html"), "<script>start()</script>");
});
afterEach(() => rmSync(folder, { recursive: true }));

const policyFor = (sentryDsn: string) =>
  execFileSync(process.execPath, ["scripts/csp-hashes.mjs", folder], {
    encoding: "utf8",
    env: { ...process.env, NEXT_PUBLIC_SENTRY_DSN: sentryDsn },
  });

describe("page Content Security Policy", () => {
  it("connects only to the host of the configured Sentry address", () => {
    expect(policyFor("https://key@o42.ingest.us.sentry.io/7")).toContain(
      "connect-src 'self' https://o42.ingest.us.sentry.io; ",
    );
  });

  it("connects to no other host without a Sentry address", () => {
    expect(policyFor("")).toContain("connect-src 'self'; ");
  });

  it("refuses a base element", () => {
    expect(policyFor("")).toContain("base-uri 'none'; ");
  });
});
