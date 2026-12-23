import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

  it("refuses a file that lost a key", () => {
    expect(check({ courtVenue: undefined })).toEqual({ status: 1, problems: ["legal.json: courtVenue is empty"] });
  });

  it("refuses texts that take effect before their review, and accepts the same day", () => {
    expect(check({ reviewedOn: "2026-12-24" })).toEqual({
      status: 1,
      problems: ["legal.json: policyVersion is earlier than reviewedOn"],
    });
    expect(check({ reviewedOn: "2026-12-23" })).toEqual({ status: 0, problems: [] });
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

describe("release", () => {
  const UNCOMMITTED = "error: web/src/config/legal.json has changes that are not committed\n";
  const run = (command: string, ...args: string[]) => spawnSync(command, args, { cwd: folder, encoding: "utf8" });
  const release = () => run("bash", "scripts/release.sh", "1.0.0", "Title").stdout;
  const stage = () => run("git", "add", ".");
  const commit = () =>
    run(
      "git",
      ...["user.name=Test", "user.email=test@example.com", "commit.gpgsign=false", "core.hooksPath=/dev/null"].flatMap(
        (setting) => ["-c", setting],
      ),
      ...["commit", "-q", "-m", "test"],
    );

  it("refuses legal values that are filled but not committed", () => {
    const legalPath = join(folder, "web/src/config/legal.json");
    mkdirSync(join(folder, "web/src/config"), { recursive: true });
    cpSync("scripts/legal-check.mjs", join(folder, "web/scripts/legal-check.mjs"));
    cpSync("../scripts/release.sh", join(folder, "scripts/release.sh"));
    writeFileSync(legalPath, JSON.stringify({ ...FILLED, courtVenue: "" }));
    run("git", "init", "-q", "-b", "feature");
    stage();
    commit();

    writeFileSync(legalPath, JSON.stringify(FILLED));
    expect(release()).toBe(UNCOMMITTED);
    stage();
    expect(release()).toBe(UNCOMMITTED);
    commit();
    expect(release()).toBe("error: not on developer\n");
  });
});
