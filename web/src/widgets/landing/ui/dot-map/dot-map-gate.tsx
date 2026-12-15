"use client";

import { useEffect, useRef } from "react";

interface SceneNavigator extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

const IDLE_FALLBACK_MS = 200;

const canRenderScene = () => {
  const sceneNavigator: SceneNavigator = navigator;
  if (!window.matchMedia("(min-width: 1024px)").matches) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (sceneNavigator.deviceMemory !== undefined && sceneNavigator.deviceMemory <= 4) return false;
  return sceneNavigator.connection?.saveData !== true;
};

const whenIdle = (callback: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(callback);
    return () => window.cancelIdleCallback(handle);
  }
  const handle = setTimeout(callback, IDLE_FALLBACK_MS);
  return () => clearTimeout(handle);
};

export const DotMapGate = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canRenderScene()) return;

    let active = true;
    let dispose: (() => void) | undefined;
    const cancelIdle = whenIdle(() => {
      void import("./dot-map-scene").then(({ mountDotMap }) => {
        if (active) dispose = mountDotMap(container);
      });
    });

    return () => {
      active = false;
      cancelIdle();
      dispose?.();
    };
  }, []);

  return (
    <div ref={containerRef} aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-1/2" />
  );
};
