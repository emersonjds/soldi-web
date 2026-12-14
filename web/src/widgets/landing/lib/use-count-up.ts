"use client";

import { useEffect, useRef, useState } from "react";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Holds `final` until the element is first in view, then counts from zero to it after `delayMs`; the prerendered HTML keeps `final`. */
export const useCountUp = <Target extends Element>(final: number, durationMs = 1400, delayMs = 0) => {
  const ref = useRef<Target>(null);
  const [value, setValue] = useState(final);

  useEffect(() => {
    if (prefersReducedMotion() || ref.current === null) return;
    const element = ref.current;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      setValue(0);
      let start: number | undefined;
      const step = (now: number) => {
        start ??= now + delayMs;
        const progress = Math.min(Math.max(now - start, 0) / durationMs, 1);
        setValue(final * (1 - (1 - progress) ** 3));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [final, durationMs, delayMs]);

  return { ref, value, settled: value === final };
};
