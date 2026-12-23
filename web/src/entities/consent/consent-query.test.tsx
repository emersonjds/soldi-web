import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import legal from "@/config/legal.json";
import type { Schemas } from "@/shared/api/client";
import { renderHookWithQuery } from "@/test/render";
import { problem, stubApi } from "@/test/stub-api";

import { useConsents, useUpdateResearchConsent } from "./consent-query";

const OFF: Schemas["Consents"] = { research: { granted: false, policy_version: null, decided_at: null } };
const ON: Schemas["Consents"] = {
  research: { granted: true, policy_version: legal.policyVersion, decided_at: "2026-12-23T12:00:00.000Z" },
};

const isSamePerson = async () => true;

afterEach(() => {
  vi.useRealTimers();
  window.dispatchEvent(new Event("online"));
});

describe("consents", () => {
  it("loads the consents, even while the browser reports no connection", async () => {
    window.dispatchEvent(new Event("offline"));
    stubApi({ "GET /api/me/consents": { status: 200, body: OFF } });
    const { result } = renderHookWithQuery(() => useConsents());

    await waitFor(() => expect(result.current.data).toEqual(OFF));
  });

  it("follows a change made in another window", async () => {
    vi.useFakeTimers();
    stubApi({ "GET /api/me/consents": { status: 200, body: OFF } });
    const { result } = renderHookWithQuery(() => useConsents());
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(result.current.data).toEqual(OFF);

    const requests = stubApi({ "GET /api/me/consents": { status: 200, body: ON } });
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    expect(requests).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(result.current.data).toEqual(ON);
  });

  it.each([true, false])("sends granted %s with the policy version and keeps the answer", async (granted) => {
    const answer = granted ? ON : OFF;
    const requests = stubApi({ "PUT /api/me/consents/research": { status: 200, body: answer } });
    const { result, client } = renderHookWithQuery(() => useUpdateResearchConsent(isSamePerson));

    await act(() => result.current.mutateAsync(granted));

    expect(await requests[0].json()).toEqual({ granted, policy_version: legal.policyVersion });
    expect(client.getQueryData(["consents"])).toEqual(answer);
  });

  it("fails at once without a connection instead of holding the change for later", async () => {
    window.dispatchEvent(new Event("offline"));
    const send = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", send);
    const { result } = renderHookWithQuery(() => useUpdateResearchConsent(isSamePerson));

    act(() => result.current.mutate(true));

    await waitFor(() => expect(result.current.isError).toBe(true));
    window.dispatchEvent(new Event("online"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("keeps the saved choice when an older read answers after it", async () => {
    let answerRead: (response: Response) => void = () => undefined;
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    vi.stubGlobal("fetch", async (request: Request) =>
      request.method === "PUT" ? json(ON) : new Promise<Response>((resolve) => (answerRead = resolve)),
    );
    const { result } = renderHookWithQuery(() => ({
      consents: useConsents(),
      save: useUpdateResearchConsent(isSamePerson),
    }));

    await act(() => result.current.save.mutateAsync(true));
    answerRead(json(OFF));
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(result.current.consents.data).toEqual(ON);
  });

  it("surfaces the server's refusal", async () => {
    stubApi({ "PUT /api/me/consents/research": { status: 422, body: problem(422, "policy_version") } });
    const { result } = renderHookWithQuery(() => useUpdateResearchConsent(isSamePerson));

    await expect(result.current.mutateAsync(true)).rejects.toThrow("policy_version");
  });
});
