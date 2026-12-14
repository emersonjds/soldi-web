import type { CSSProperties } from "react";

/** Staggers `.reveal-up` siblings along their view timeline. */
export const revealIndex = (index: number) => ({ "--reveal-index": index }) as CSSProperties;
