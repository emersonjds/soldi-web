// SOL-251: refuses a release while a value of the legal pages is empty or a date is not real.
// Usage: node scripts/legal-check.mjs [path to legal.json]
import { readFileSync } from "node:fs";

const DATES = ["reviewedOn", "policyVersion"];

const isRealDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const path = process.argv[2] ?? new URL("../src/config/legal.json", import.meta.url);
const problems = Object.entries(JSON.parse(readFileSync(path, "utf8"))).flatMap(([key, value]) => {
  if (!String(value ?? "").trim()) return [`${key} is empty`];
  if (DATES.includes(key) && !isRealDate(value)) return [`${key} is not a real YYYY-MM-DD date`];
  return [];
});

for (const problem of problems) console.error(`legal.json: ${problem}`);
if (problems.length > 0) process.exitCode = 1;
