import { useState } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { todayISO } from "./date";
import { DayGate } from "./day-gate";

/** Reads the day once, as a component kept by React Compiler does. */
const Screen = ({ sheet = false }: { sheet?: boolean }) => {
  const [today] = useState(() => todayISO());
  return (
    <>
      <p>{today}</p>
      <input aria-label="Valor" />
      <button type="button">Fechar</button>
      {sheet && <div role="dialog" />}
    </>
  );
};

const renderGate = (sheet = false) => {
  const client = new QueryClient();
  const refetch = vi.spyOn(client, "invalidateQueries");
  const ui = (open: boolean) => (
    <QueryClientProvider client={client}>
      <DayGate>
        <Screen sheet={open} />
      </DayGate>
    </QueryClientProvider>
  );
  const { rerender } = render(ui(sheet));
  return { refetch, show: (open: boolean) => rerender(ui(open)) };
};

const comeBack = () => fireEvent(document, new Event("visibilitychange"));

describe("DayGate (SOL-304)", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 30) }));
  afterEach(() => vi.useRealTimers());

  it("restarts the screens on the new day and refetches when midnight passes with the tab open", () => {
    const { refetch } = renderGate();
    expect(screen.getByText("2026-12-31")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(30_000));

    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("restarts at once when the tab comes back on another day, and only then", () => {
    const { refetch } = renderGate();
    comeBack();
    expect(refetch).not.toHaveBeenCalled();

    vi.setSystemTime(new Date(2027, 0, 1, 8));
    comeBack();

    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
  });

  it("waits for an open sheet to close, so nothing typed is lost", () => {
    const { show } = renderGate(true);
    vi.setSystemTime(new Date(2027, 0, 1, 8));
    comeBack();
    expect(screen.getByText("2026-12-31")).toBeInTheDocument();

    show(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
  });

  it("waits while a field has the focus, not a button", () => {
    renderGate();
    act(() => screen.getByLabelText("Valor").focus());
    vi.setSystemTime(new Date(2027, 0, 1, 8));
    comeBack();
    expect(screen.getByText("2026-12-31")).toBeInTheDocument();

    act(() => screen.getByRole("button").focus());
    comeBack();
    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
  });
});
