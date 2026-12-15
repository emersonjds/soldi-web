import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DotMapGate } from "../dot-map-gate";

const scene = vi.hoisted(() => ({ imported: vi.fn(), mount: vi.fn(), dispose: vi.fn() }));

vi.mock("../dot-map-scene", () => {
  scene.imported();
  return { mountDotMap: scene.mount };
});

const setup = ({ desktop = true, reducedMotion = false } = {}) => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("min-width: 1024px") ? desktop : query.includes("reduce") && reducedMotion,
        media: query,
      }) satisfies Pick<MediaQueryList, "matches" | "media">,
  );
};

const setNavigator = (name: "deviceMemory" | "connection", value: unknown) =>
  Object.defineProperty(navigator, name, { value, configurable: true });

const queueIdle = () => {
  const pending: IdleRequestCallback[] = [];
  vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => pending.push(callback));
  vi.stubGlobal("cancelIdleCallback", vi.fn());
  return () => {
    for (const callback of pending) callback({ didTimeout: false, timeRemaining: () => 50 });
  };
};

const flushImport = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("DotMapGate", () => {
  beforeEach(() => {
    vi.resetModules();
    scene.imported.mockClear();
    scene.mount.mockReset().mockReturnValue(scene.dispose);
    scene.dispose.mockClear();
    setNavigator("deviceMemory", undefined);
    setNavigator("connection", undefined);
    setup();
  });

  it.each([
    ["the phone layout", () => setup({ desktop: false })],
    ["reduced motion", () => setup({ reducedMotion: true })],
    ["4 GB of memory or less", () => setNavigator("deviceMemory", 4)],
    ["data saver", () => setNavigator("connection", { saveData: true })],
  ])("never imports the scene under %s", async (_condition, apply) => {
    apply();
    const runIdle = queueIdle();
    render(<DotMapGate />);
    runIdle();
    await flushImport();

    expect(scene.imported).not.toHaveBeenCalled();
    expect(scene.mount).not.toHaveBeenCalled();
  });

  it("imports and mounts the scene only once the browser is idle", async () => {
    setNavigator("deviceMemory", 8);
    setNavigator("connection", { saveData: false });
    const runIdle = queueIdle();
    const { container } = render(<DotMapGate />);
    await flushImport();
    expect(scene.mount).not.toHaveBeenCalled();

    runIdle();

    await waitFor(() => expect(scene.mount).toHaveBeenCalledWith(container.firstElementChild));
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("falls back to a timeout without requestIdleCallback and disposes the scene on unmount", async () => {
    vi.stubGlobal("requestIdleCallback", undefined);
    const { unmount } = render(<DotMapGate />);
    await waitFor(() => expect(scene.mount).toHaveBeenCalledOnce());

    unmount();

    expect(scene.dispose).toHaveBeenCalledOnce();
  });

  it("cancels the idle callback and never mounts when unmounted first", async () => {
    queueIdle();
    const { unmount } = render(<DotMapGate />);

    unmount();
    await flushImport();

    expect(window.cancelIdleCallback).toHaveBeenCalled();
    expect(scene.mount).not.toHaveBeenCalled();
  });

  it("drops a scene that resolves after unmount, and tolerates a scene that failed to start", async () => {
    const runIdle = queueIdle();
    const { unmount } = render(<DotMapGate />);
    runIdle();
    unmount();
    await flushImport();
    expect(scene.mount).not.toHaveBeenCalled();

    scene.mount.mockReturnValue(undefined);
    const second = render(<DotMapGate />);
    runIdle();
    await waitFor(() => expect(scene.mount).toHaveBeenCalledOnce());
    expect(() => second.unmount()).not.toThrow();
  });
});
