import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api, dataOrThrow, okOrThrow } from "@/shared/api/client";
import { router, setPathname } from "@/test/next-navigation";
import { renderHookWithQuery, renderWithQuery } from "@/test/render";
import { ANA, anonymous, problem, signedIn, stubApi } from "@/test/stub-api";

import { redirectFor, SessionGate, SessionProvider, useAdmin, useFeature, useLeave, useMe } from "./session";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const NEW_USER = { ...ANA, onboarded: false, tour_seen: false };
const NO_TOUR = { ...ANA, tour_seen: false };

const leavePrivateKeys = () => {
  localStorage.setItem("soldi-signed-in", "1");
  localStorage.setItem("soldi:simulations:ana", "[]");
  localStorage.setItem("soldi:last-category:daily", "mercado");
  localStorage.setItem("soldi:last-category:income", "salario");
  localStorage.setItem("theme", "light");
};

describe("redirectFor", () => {
  it.each([
    [null, "/", "/entrar"],
    [null, "/mes", "/entrar"],
    [NEW_USER, "/", "/onboarding"],
    [NEW_USER, "/mes", "/onboarding"],
    [NEW_USER, "/onboarding", undefined],
    [NEW_USER, "/tour", "/onboarding"],
    [NO_TOUR, "/", "/mes"],
    [NO_TOUR, "/onboarding", "/mes"],
    [NO_TOUR, "/mes", undefined],
    [NO_TOUR, "/tour", undefined],
    [ANA, "/tour", undefined],
    [ANA, "/", "/mes"],
    [ANA, "/onboarding", "/mes"],
    [ANA, "/mes", undefined],
    [ANA, "/ajustes", undefined],
  ])("sends %o at %s to %s", (user, path, target) => {
    expect(redirectFor(user, path)).toBe(target);
  });
});

describe("useFeature and useAdmin", () => {
  const access = async (reply: { status: number; body: unknown }) => {
    stubApi({ "GET /api/auth/me": reply });
    const { result } = renderHookWithQuery(() => ({ me: useMe(), cards: useFeature("cards"), admin: useAdmin() }));
    expect(result.current).toMatchObject({ cards: false, admin: false });
    await waitFor(() => expect(result.current.me.isPending).toBe(false));
    return { cards: result.current.cards, admin: result.current.admin };
  };

  it("are on when the account has the feature and is the owner", async () => {
    expect(await access({ status: 200, body: { ...ANA, admin: true, features: ["cards"] } })).toEqual({
      cards: true,
      admin: true,
    });
  });

  it.each([
    ["the account has neither", { status: 200, body: ANA }],
    [
      "an older API answers without the fields",
      { status: 200, body: { ...ANA, admin: undefined, features: undefined } },
    ],
    ["nobody is signed in", { status: 401, body: problem(401, "Entre na sua conta.") }],
    ["the read fails", { status: 500, body: problem(500, "Falhou.") }],
  ])("are off when %s", async (_case, reply) => {
    expect(await access(reply)).toEqual({ cards: false, admin: false });
  });
});

describe("useMe", () => {
  it("fails with the answer's status, so a 4xx is not reported as a bug", async () => {
    stubApi({ "GET /api/auth/me": { status: 403, body: problem(403, "Proibido.") } });
    const { result } = renderHookWithQuery(() => useMe());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error).toMatchObject({ status: 403 });
  });

  it("leaves the signed-in marker once it reads a user", async () => {
    signedIn();
    const { result } = renderHookWithQuery(() => useMe());

    await waitFor(() => expect(result.current.data).toEqual(ANA));
    expect(localStorage.getItem("soldi-signed-in")).not.toBeNull();
  });

  it("drops the cached answers and the private keys when the session is gone", async () => {
    leavePrivateKeys();
    signedIn();
    const { result, client } = renderHookWithQuery(() => useMe());
    await waitFor(() => expect(result.current.data).toEqual(ANA));
    client.setQueryData(["settings"], { opening_balance: "1842.10" });

    anonymous();
    await result.current.refetch();

    await waitFor(() => expect(result.current.data).toBeNull());
    expect(client.getQueryData(["settings"])).toBeUndefined();
    expect(Object.keys(localStorage)).toEqual(["theme"]);
  });
});

describe("SessionGate", () => {
  beforeEach(() => {
    router.replace.mockClear();
  });

  it("shows the page to an onboarded user", async () => {
    signedIn();
    setPathname("/mes");
    renderWithQuery(<SessionGate>conteúdo</SessionGate>);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(await screen.findByText("conteúdo")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends a visitor without a session to sign-in", async () => {
    anonymous();
    setPathname("/mes");
    renderWithQuery(<SessionGate>conteúdo</SessionGate>);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/entrar"));
    expect(screen.queryByText("conteúdo")).not.toBeInTheDocument();
  });

  it("sends a user who has not onboarded to onboarding", async () => {
    signedIn({}, NEW_USER);
    setPathname("/");
    renderWithQuery(<SessionGate>conteúdo</SessionGate>);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("offers a retry when the session cannot be read", async () => {
    const requests = stubApi({ "GET /api/auth/me": { status: 500, body: problem(500, "Falhou.") } });
    setPathname("/mes");
    renderWithQuery(<SessionGate>conteúdo</SessionGate>);

    await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    await waitFor(() => expect(requests).toHaveLength(2));
  });
});

describe("SessionProvider", () => {
  const Balance = () => {
    const queryClient = useQueryClient();
    const balance = useQuery({
      queryKey: ["settings"],
      queryFn: async () => dataOrThrow(await api.GET("/api/settings")).opening_balance,
    });
    const save = useMutation({ mutationFn: async () => okOrThrow(await api.POST("/api/me/tour-seen")) });
    return (
      <>
        <p>{balance.data}</p>
        <button type="button" onClick={() => queryClient.invalidateQueries({ queryKey: ["settings"] })}>
          Atualizar
        </button>
        <button type="button" onClick={() => save.mutate()}>
          Salvar
        </button>
      </>
    );
  };

  it.each(["Atualizar", "Salvar"])("takes the private data away when %s meets a 401", async (action) => {
    router.replace.mockClear();
    setPathname("/mes");
    leavePrivateKeys();
    signedIn();
    render(
      <SessionProvider>
        <SessionGate>
          <Balance />
        </SessionGate>
      </SessionProvider>,
    );
    expect(await screen.findByText("1842.10")).toBeInTheDocument();

    const refused = { status: 401, body: problem(401, "Entre na sua conta.") };
    const requests = anonymous({ "GET /api/settings": refused, "POST /api/me/tour-seen": refused });
    await userEvent.click(screen.getByRole("button", { name: action }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/entrar"));
    expect(screen.queryByText("1842.10")).not.toBeInTheDocument();
    expect(Object.keys(localStorage)).toEqual(["theme"]);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);
  });
});

describe("useLeave", () => {
  it("forgets every private key in this browser, and nothing else, before going to sign-in", async () => {
    localStorage.clear();
    localStorage.setItem("soldi:simulations:ana", "[]");
    localStorage.setItem("soldi:simulations:bia", "[]");
    localStorage.setItem("soldi:last-category:bill", "luz");
    localStorage.setItem("theme", "light");
    const { result } = renderHookWithQuery(() => useLeave(async () => undefined));

    result.current.mutate();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/entrar"));
    expect(Object.keys(localStorage)).toEqual(["theme"]);
  });

  it("forgets the histories even when the session already expired", async () => {
    localStorage.clear();
    localStorage.setItem("soldi:simulations:ana", "[]");
    stubApi({ "POST /api/auth/sign-out": { status: 401, body: problem(401, "Sessão expirada") } });
    const { result } = renderHookWithQuery(() => useLeave(async () => okOrThrow(await api.POST("/api/auth/sign-out"))));

    result.current.mutate();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(localStorage.getItem("soldi:simulations:ana")).toBeNull();
  });

  it("drops the signed-in marker after leaving, so the landing stops asking for the session", async () => {
    localStorage.setItem("soldi-signed-in", "1");
    const { result } = renderHookWithQuery(() => useLeave(async () => undefined));

    result.current.mutate();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/entrar"));
    expect(localStorage.getItem("soldi-signed-in")).toBeNull();
  });
});
