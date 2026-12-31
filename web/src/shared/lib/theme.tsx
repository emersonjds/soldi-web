"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

export const THEMES = ["light", "dark", "auto"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABEL: Record<Theme, string> = { light: "Claro", dark: "Escuro", auto: "Automático" };

const DEVICE_IS_DARK = "(prefers-color-scheme: dark)";

/** Runs before the first paint. Constant: scripts/csp-hashes.mjs hashes it from the export. */
const BOOT_SCRIPT = `try{const theme=localStorage.getItem("soldi:theme");if(theme==="dark"||(theme==="auto"&&matchMedia("${DEVICE_IS_DARK}").matches))document.documentElement.classList.add("dark")}catch{}`;

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

/** Kept for the visit when storage throws (private mode, blocked, full). */
let unstored: Theme | undefined;

const toTheme = (value: string | null) => THEMES.find((theme) => theme === value) ?? "light";

const readTheme = () => {
  if (unstored) return unstored;
  try {
    return toTheme(localStorage.getItem("soldi:theme"));
  } catch {
    return "light";
  }
};

export const chooseTheme = (value: string) => {
  const theme = toTheme(value);
  try {
    localStorage.setItem("soldi:theme", theme);
    unstored = undefined;
  } catch {
    unstored = theme;
  }
  for (const listener of listeners) listener();
};

export const useTheme = () => useSyncExternalStore(subscribe, readTheme, () => "light" as const);

/** D67: the signed-in pages wear the stored theme; every other page is light. */
export const AppTheme = () => {
  // Reads storage itself: useTheme says "light" while hydrating, which would flash.
  useLayoutEffect(() => {
    const page = document.documentElement;
    const device = window.matchMedia(DEVICE_IS_DARK);
    const paint = () => {
      const theme = readTheme();
      page.classList.toggle("dark", theme === "dark" || (theme === "auto" && device.matches));
    };
    paint();
    const unsubscribe = subscribe(paint);
    device.addEventListener("change", paint);
    return () => {
      unsubscribe();
      device.removeEventListener("change", paint);
      page.classList.remove("dark");
    };
  }, []);

  // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant string
  return <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />;
};
