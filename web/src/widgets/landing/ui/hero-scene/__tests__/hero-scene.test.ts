import { afterEach, describe, expect, it, vi } from "vitest";

import { mountHeroScene } from "../hero-scene";

const webgl = vi.hoisted(() => ({ fails: false, renders: vi.fn(), disposed: vi.fn() }));

vi.mock("three", async (importOriginal) => {
  const three = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    constructor() {
      if (webgl.fails) throw new Error("Error creating WebGL context.");
    }
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = webgl.renders;
    dispose = webgl.disposed;
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});

describe("mountHeroScene", () => {
  afterEach(() => {
    webgl.fails = false;
    webgl.renders.mockClear();
    webgl.disposed.mockClear();
  });

  it("draws into a canvas inside the container and takes it all down on dispose", async () => {
    const container = document.createElement("div");
    const dispose = mountHeroScene(container);

    expect(container.querySelector("canvas")).not.toBeNull();
    await vi.waitFor(() => expect(webgl.renders.mock.calls.length).toBeGreaterThan(1));
    window.dispatchEvent(new PointerEvent("pointermove", { clientX: 900, clientY: 100 }));
    document.dispatchEvent(new Event("visibilitychange"));

    dispose?.();

    expect(container.querySelector("canvas")).toBeNull();
    expect(webgl.disposed).toHaveBeenCalledOnce();
  });

  it("renders nothing when the WebGL context cannot be created", () => {
    webgl.fails = true;
    const container = document.createElement("div");

    expect(mountHeroScene(container)).toBeUndefined();
    expect(container.childElementCount).toBe(0);
  });
});
