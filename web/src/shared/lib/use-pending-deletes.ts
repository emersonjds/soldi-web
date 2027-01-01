import { useEffect, useRef } from "react";

/** The deletes waiting on Desfazer, by id; each still leaves when the tab closes, hides or the route changes. */
export const usePendingDeletes = () => {
  const pending = useRef(new Map<string, () => unknown>());
  useEffect(() => {
    const flush = () => {
      for (const commit of pending.current.values()) commit();
    };
    const flushHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushHidden);
      flush();
    };
  }, []);
  return pending;
};
