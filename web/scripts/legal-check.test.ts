import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FILLED = {
  controllerName: "Pessoa de Teste",
  controllerDocument: "CPF de teste",
  privacyEmail: "privacidade@example.com",
  dataProtectionContact: "Contato de Teste",
  courtVenue: "Foro de Teste",
  reviewedOn: "2026-12-20",
  policyVersion: "2026-12-23",
};

let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "soldi-legal-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

const check = (values: Partial<typeof FILLED>) => {
  const path = join(folder, "legal.json");
  writeFileSync(path, JSON.stringify({ ...FILLED, ...values }));
  const { status, stderr } = spawnSync(process.execPath, ["scripts/legal-check.mjs", path], { encoding: "utf8" });
  return { status, problems: stderr.split("\n").filter(Boolean) };
};

describe("legal check", () => {
  it("passes when every value is filled", () => {
    expect(check({})).toEqual({ status: 0, problems: [] });
  });

  it("names every empty value, one per line", () => {
    const unknown = {
      controllerName: "",
      controllerDocument: "",
      privacyEmail: "",
      dataProtectionContact: "",
      courtVenue: "",
      reviewedOn: "",
    };

    expect(check(unknown)).toEqual({
      status: 1,
      problems: [
        "legal.json: controllerName is empty",
        "legal.json: controllerDocument is empty",
        "legal.json: privacyEmail is empty",
        "legal.json: dataProtectionContact is empty",
        "legal.json: courtVenue is empty",
        "legal.json: reviewedOn is empty",
      ],
    });
  });

  it("refuses a value of only spaces", () => {
    expect(check({ courtVenue: "   " })).toEqual({ status: 1, problems: ["legal.json: courtVenue is empty"] });
  });

  it.each(["2026-02-30", "2026-13-01", "23/12/2026", "2026-12-23 "])("refuses %j as a date", (date) => {
    expect(check({ policyVersion: date, reviewedOn: date })).toEqual({
      status: 1,
      problems: [
        "legal.json: reviewedOn is not a real YYYY-MM-DD date",
        "legal.json: policyVersion is not a real YYYY-MM-DD date",
      ],
    });
  });
});
