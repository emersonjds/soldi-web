import { afterEach, describe, expect, it, vi } from "vitest";

import { clearSignedIn, hasSignedInMarker, markSignedIn } from "./signed-in";

describe("signed-in marker when site data is blocked", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reads as signed out and never throws", () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

    expect(hasSignedInMarker()).toBe(false);
    expect(() => markSignedIn()).not.toThrow();
    expect(() => clearSignedIn()).not.toThrow();
  });
});
