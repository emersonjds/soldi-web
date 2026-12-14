import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubIntersection } from "@/test/intersection";

import { useCountUp } from "../use-count-up";

const Counter = () => {
  const { ref, value } = useCountUp<HTMLSpanElement>(1248.9);
  return (
    <span ref={ref} data-testid="counter">
      {value.toFixed(2)}
    </span>
  );
};

const preferReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query === "(prefers-reduced-motion: reduce)",
        media: query,
      }) satisfies Pick<MediaQueryList, "matches" | "media"> as MediaQueryList,
  );

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("useCountUp (SOL-249 slice 3)", () => {
  it("counts from zero once in view and lands on the final value", () => {
    vi.useFakeTimers();
    preferReducedMotion(false);
    const intersection = stubIntersection();
    render(<Counter />);
    const counter = screen.getByTestId("counter");

    intersection.show(counter);
    expect(counter).toHaveTextContent("0.00");

    act(() => vi.advanceTimersByTime(700));
    const halfway = Number(counter.textContent);
    expect(halfway).toBeGreaterThan(0);
    expect(halfway).toBeLessThan(1248.9);

    act(() => vi.advanceTimersByTime(2000));
    expect(counter).toHaveTextContent("1248.90");
  });

  it("shows the final value at once under reduced motion", () => {
    preferReducedMotion(true);
    const intersection = stubIntersection();
    render(<Counter />);
    const counter = screen.getByTestId("counter");

    expect(intersection.observers).toHaveLength(0);
    expect(counter).toHaveTextContent("1248.90");
  });
});
