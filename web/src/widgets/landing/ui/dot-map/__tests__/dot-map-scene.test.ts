import { afterEach, describe, expect, it, vi } from "vitest";

import { mountDotMap } from "../dot-map-scene";

const webgl = vi.hoisted(() => ({ draws: vi.fn(), deletesProgram: vi.fn(), losesContext: vi.fn() }));

const fakeContext = new Proxy(
  {},
  {
    get: (_target, name) => {
      if (name === "drawArrays") return webgl.draws;
      if (name === "deleteProgram") return webgl.deletesProgram;
      if (name === "getExtension") return () => ({ loseContext: webgl.losesContext });
      if (name === "getAttribLocation") return () => 0;
      if (typeof name === "string" && /^[A-Z_]+$/.test(name)) return 1;
      return () => ({});
    },
  },
);

const stubContext = (context: object | null) =>
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => context, configurable: true });

describe("mountDotMap", () => {
  afterEach(() => {
    webgl.draws.mockClear();
    webgl.deletesProgram.mockClear();
    webgl.losesContext.mockClear();
  });

  it("draws the dots into a canvas inside the container and takes it all down on dispose", async () => {
    stubContext(fakeContext);
    const container = document.body.appendChild(document.createElement("div"));
    const dispose = mountDotMap(container);

    expect(container.querySelector("canvas")).not.toBeNull();
    await vi.waitFor(() => expect(webgl.draws.mock.calls.length).toBeGreaterThan(1));
    window.dispatchEvent(new PointerEvent("pointermove", { clientX: 900, clientY: 100 }));
    document.dispatchEvent(new Event("visibilitychange"));

    dispose?.();

    expect(container.querySelector("canvas")).toBeNull();
    expect(webgl.deletesProgram).toHaveBeenCalledOnce();
    expect(webgl.losesContext).toHaveBeenCalledOnce();
  });

  it("renders nothing when the browser has no WebGL", () => {
    stubContext(null);
    const container = document.createElement("div");

    expect(mountDotMap(container)).toBeUndefined();
    expect(container.querySelector("canvas")).toBeNull();
  });
});
