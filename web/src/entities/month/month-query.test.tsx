import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderHookWithQuery } from "@/test/render";
import { MONTH, problem, stubApi } from "@/test/stub-api";

import { useMonth } from "./month-query";

const SPAN = { from: "2026-10", to: "2026-12" };
const SPAN_REPLIES = {
  "GET /api/months/2026-10": { status: 200, body: { ...MONTH, month: "2026-10" } },
  "GET /api/months/2026-11": { status: 200, body: MONTH },
  "GET /api/months/2026-12": { status: 200, body: { ...MONTH, month: "2026-12" } },
  "GET /api/transactions": { status: 200, body: [] },
};

describe("useMonth", () => {
  it("loads the month view by YYYY-MM", async () => {
    const requests = stubApi({ "GET /api/months/2026-11": { status: 200, body: MONTH } });
    const { result, client } = renderHookWithQuery(() => useMonth("2026-11"));

    await waitFor(() => expect(result.current.data).toEqual(MONTH));
    expect(requests).toHaveLength(1);
    expect(client.getQueryData(["month", "2026-11"])).toEqual(MONTH);
  });

  it("fails with the server's detail", async () => {
    stubApi({ "GET /api/months/2026-10": { status: 422, body: problem(422, "month-before-opening") } });
    const { result } = renderHookWithQuery(() => useMonth("2026-10"));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("month-before-opening");
  });

  it("reads a month the page's span covers from its one range request (SOL-255)", async () => {
    const requests = stubApi(SPAN_REPLIES);
    const { result } = renderHookWithQuery(() => [useMonth("2026-11"), useMonth("2026-12")], undefined, SPAN);

    await waitFor(() => expect(result.current[0].data).toEqual(MONTH));
    expect(result.current[1].data?.month).toBe("2026-12");
    expect(requests.map((request) => new URL(request.url).search)).toEqual(["?from=2026-10&to=2026-12"]);
  });

  it("reads a month outside the span on its own, and waits while the span is pending (SOL-255)", async () => {
    const requests = stubApi({ "GET /api/months/2027-01": { status: 200, body: { ...MONTH, month: "2027-01" } } });
    const outside = renderHookWithQuery(() => useMonth("2027-01"), undefined, SPAN);
    const pending = renderHookWithQuery(() => useMonth("2026-11"), undefined, "pending");

    await waitFor(() => expect(outside.result.current.data?.month).toBe("2027-01"));
    expect(pending.result.current.fetchStatus).toBe("idle");
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual(["/api/months/2027-01"]);
  });
});
