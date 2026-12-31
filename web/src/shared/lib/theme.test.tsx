import { act, render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppTheme, chooseTheme, useTheme } from "./theme";

const root = document.documentElement;

/** A device whose color scheme the test flips. */
const stubDevice = (dark: boolean) => {
  const listeners = new Set<() => void>();
  const device = {
    matches: dark,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal("matchMedia", (query: string) =>
    query === "(prefers-color-scheme: dark)" ? device : { ...device, matches: false },
  );
  return {
    listeners,
    turn: (next: boolean) =>
      act(() => {
        device.matches = next;
        for (const listener of listeners) listener();
      }),
  };
};

const blockStorage = () => {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
};

const runBootScript = () => {
  const holder = document.createElement("div");
  holder.innerHTML = renderToString(<AppTheme />);
  new Function(holder.querySelector("script")?.textContent ?? "")();
};

beforeEach(() => root.classList.remove("dark"));

const CASES: [stored: string | null, deviceDark: boolean, dark: boolean][] = [
  ["light", true, false],
  ["dark", false, true],
  ["auto", true, true],
  ["auto", false, false],
  [null, true, false],
  ["sepia", true, false],
];

describe.each([
  { painter: "the boot script", paint: runBootScript },
  { painter: "the mounted theme", paint: () => render(<AppTheme />) },
])("$painter", ({ paint }) => {
  it.each(CASES)("reads %s on a device that prefers dark: %s, and paints dark: %s", (stored, deviceDark, dark) => {
    if (stored) localStorage.setItem("soldi:theme", stored);
    stubDevice(deviceDark);

    paint();

    expect(root.classList.contains("dark")).toBe(dark);
  });

  it("is light when the browser blocks storage", () => {
    stubDevice(true);
    blockStorage();

    paint();

    expect(root).not.toHaveClass("dark");
  });
});

describe("AppTheme", () => {
  it("follows the device under Automático, and not under Claro", () => {
    const device = stubDevice(false);
    localStorage.setItem("soldi:theme", "auto");
    render(<AppTheme />);

    device.turn(true);
    expect(root).toHaveClass("dark");
    device.turn(false);
    expect(root).not.toHaveClass("dark");

    localStorage.setItem("soldi:theme", "light");
    device.turn(true);
    expect(root).not.toHaveClass("dark");
  });

  it("leaves the page light and stops listening when the app closes", () => {
    const device = stubDevice(false);
    localStorage.setItem("soldi:theme", "dark");
    const { unmount } = render(<AppTheme />);
    expect(root).toHaveClass("dark");

    unmount();

    expect(root).not.toHaveClass("dark");
    expect(device.listeners.size).toBe(0);
  });

  it("never drops the class the boot script set while the page hydrates", () => {
    stubDevice(false);
    localStorage.setItem("soldi:theme", "dark");
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(<AppTheme />);
    runBootScript();
    const observer = new MutationObserver(() => undefined);
    observer.observe(root, { attributeFilter: ["class"], attributeOldValue: true });

    render(<AppTheme />, { container, hydrate: true });

    const classes = observer.takeRecords().map((record) => record.oldValue);
    observer.disconnect();
    expect([...classes, root.className].every((name) => name?.includes("dark"))).toBe(true);
  });

  it("follows a choice made in another tab", () => {
    stubDevice(false);
    localStorage.setItem("soldi:theme", "dark");
    render(<AppTheme />);
    const { result } = renderHook(() => useTheme());

    localStorage.setItem("soldi:theme", "light");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "soldi:theme" }));
    });

    expect(root).not.toHaveClass("dark");
    expect(result.current).toBe("light");
  });

  it("applies the choice for the visit when the browser refuses to store it", () => {
    stubDevice(false);
    localStorage.setItem("soldi:theme", "dark");
    render(<AppTheme />);
    const refusal = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });

    act(() => chooseTheme("light"));
    expect(root).not.toHaveClass("dark");

    refusal.mockRestore();
    act(() => chooseTheme("dark"));
    expect(root).toHaveClass("dark");
  });
});
