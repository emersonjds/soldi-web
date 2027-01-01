import { useSyncExternalStore } from "react";

/** Storage throws a SecurityError when the browser blocks site data; it then reads as seen, so a notice never nags. */
const storedSeen = (key: string) => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
};

export const storeSeen = (key: string) => {
  try {
    localStorage.setItem(key, "1");
  } catch {
    // Seen for this visit only.
  }
};

const subscribeNever = () => () => undefined;

/** Whether this device already saw the notice stored under `key`; true while the page is prerendered. */
export const useStoredSeen = (key: string) =>
  useSyncExternalStore(
    subscribeNever,
    () => storedSeen(key),
    () => true,
  );
