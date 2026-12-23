// SOL-251: refuses a release while a value of the legal pages is empty, a date is not real or the texts take effect before their review.
// Usage: node scripts/legal-check.mjs [path to legal.json]
import { readFileSync } from "node:fs";

const DATES = ["reviewedOn", "policyVersion"];
const KEYS = ["controllerName", "controllerDocument", "privacyEmail", "dataProtectionContact", "courtVenue", ...DATES];

const isRealDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const path = process.argv[2] ?? new URL("../src/config/legal.json", import.meta.url);
const legal = JSON.parse(readFileSync(path, "utf8"));
const problems = KEYS.flatMap((key) => {
  const value = legal[key];
  if (!String(value ?? "").trim()) return [`${key} is empty`];
  if (DATES.includes(key) && !isRealDate(value)) return [`${key} is not a real YYYY-MM-DD date`];
  return [];
});
if (problems.length === 0 && legal.policyVersion < legal.reviewedOn)
  problems.push("policyVersion is earlier than reviewedOn");

for (const problem of problems) console.error(`legal.json: ${problem}`);
if (problems.length > 0) process.exitCode = 1;
