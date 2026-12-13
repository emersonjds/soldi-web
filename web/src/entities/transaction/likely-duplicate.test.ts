import { describe, expect, it } from "vitest";

import type { Schemas } from "@/shared/api/client";
import { RESERVA, VIAGEM } from "@/test/stub-api";

import { isLikelyDuplicate } from "./likely-duplicate";

const EARLIER: Schemas["Transaction"] = {
  id: "t1000000-0000-4000-8000-0000000000d1",
  date: "2026-11-05",
  amount: "50.00",
  kind: "bill",
  category: VIAGEM,
  note: null,
};
const CREATED = { ...EARLIER, id: "t1000000-0000-4000-8000-0000000000d2" };

describe("isLikelyDuplicate", () => {
  it("is true for another entry of the same category, date and amount", () => {
    expect(isLikelyDuplicate([EARLIER, CREATED], CREATED)).toBe(true);
  });

  it("is false when the category, the date or the amount differs", () => {
    expect(isLikelyDuplicate([{ ...EARLIER, category: RESERVA }], CREATED)).toBe(false);
    expect(isLikelyDuplicate([{ ...EARLIER, date: "2026-11-04" }], CREATED)).toBe(false);
    expect(isLikelyDuplicate([{ ...EARLIER, amount: "50.01" }], CREATED)).toBe(false);
  });

  it("is false when the only match is the created entry itself", () => {
    expect(isLikelyDuplicate([CREATED], CREATED)).toBe(false);
  });
});
