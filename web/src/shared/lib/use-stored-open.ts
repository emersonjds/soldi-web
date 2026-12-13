import { useState, useSyncExternalStore } from "react";

const keyOf = (section: string) => `soldi:open:${section}`;

/** Choices kept for the visit when storage throws (private mode, blocked). */
const unstored = new Map<string, boolean>();

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const read = (section: string, initial: boolean) => {
  try {
    const stored = localStorage.getItem(keyOf(section));
    return stored === null ? initial : stored !== "closed";
  } catch {
    return unstored.get(section) ?? initial;
  }
};

/**
 * SOL-158: whether a card shows open, remembered in this browser; `initial` until a choice is stored.
 * `choose` remembers the choice for every reader of the section (SOL-255); `reveal` opens this card for this visit only.
 */
export const useStoredOpen = (section: string, initial = true) => {
  const stored = useSyncExternalStore(
    subscribe,
    () => read(section, initial),
    () => initial,
  );
  const [revealed, setRevealed] = useState(false);
  const choose = (next: boolean) => {
    setRevealed(false);
    try {
      localStorage.setItem(keyOf(section), next ? "open" : "closed");
    } catch {
      unstored.set(section, next);
    }
    for (const listener of listeners) listener();
  };
  return { open: revealed || stored, choose, reveal: () => setRevealed(true) };
};
