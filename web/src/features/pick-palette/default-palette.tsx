"use client";

import { useEffect } from "react";

import { applyPalette, DEFAULT_PALETTE, PALETTE_KEY, PALETTES } from "./palettes";

/** Holds the page in the default palette while mounted; on unmount the palette picked in Ajustes comes back. */
export const DefaultPalette = () => {
  useEffect(() => {
    applyPalette(DEFAULT_PALETTE);
    return () => {
      const stored = localStorage.getItem(PALETTE_KEY);
      const picked = PALETTES.find(({ value }) => value === stored);
      if (picked) applyPalette(picked.value);
    };
  }, []);

  return null;
};
