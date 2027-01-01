import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { describe, expect, it, vi } from "vitest";

import { SessionGate, useFeature } from "@/entities/user/session";
import type { Schemas } from "@/shared/api/client";
import { setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, problem, signedIn } from "@/test/stub-api";

import { FeatureSwitchesForm } from "./feature-switches-form";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const OWNER: Schemas["User"] = { ...ANA, admin: true };
const OFF: Schemas["FeatureSwitch"] = { feature: "cards", state: "off", changed_at: null };
const ONLY_ME: Schemas["FeatureSwitch"] = {
  feature: "cards",
  state: "only-me",
  changed_at: "2027-01-01T01:05:00.000Z",
};
const LIST = "GET /api/admin/features";
const SAVE = "PUT /api/admin/features/cards";
const ME = "GET /api/auth/me";
const LISTED_OFF = { status: 200, body: [OFF] };
const SAVED = { status: 200, body: ONLY_ME };
const FAILED = { status: 500, body: problem(500, "Falhou.") };

const CardsAccess = () => <p>{useFeature("cards") ? "Cartões liberado" : "Cartões fechado"}</p>;

const open = (replies: Parameters<typeof signedIn>[0] = {}) => {
  setPathname("/ajustes/menus");
  const requests = signedIn({ [LIST]: LISTED_OFF, ...replies }, OWNER);
  const { client } = renderWithQuery(
    <SessionGate>
      <FeatureSwitchesForm />
      <CardsAccess />
      <Toaster />
    </SessionGate>,
  );
  return { client, requests };
};

const option = (name: string) => screen.findByRole("radio", { name });

/** Holds the answer to `PUT` until the returned function runs. */
const holdSave = () => {
  const answer = globalThis.fetch;
  const held = Promise.withResolvers<void>();
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.method === "PUT") await held.promise;
    return answer(request);
  });
  return () => held.resolve();
};

describe("FeatureSwitchesForm", () => {
  it("shows skeleton rows, then one named group per feature with its state and no change yet", async () => {
    open();

    expect(await screen.findAllByTestId("row-skeleton")).not.toHaveLength(0);
    const group = await screen.findByRole("radiogroup", { name: "Cartões" });
    expect(group).toHaveAccessibleDescription("Vale no próximo acesso de cada pessoa. Nunca alterado");
    expect(screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent)).toEqual([
      "Desligado",
      "Só eu",
      "Todos",
    ]);
    expect(await option("Desligado")).toBeChecked();
    expect(screen.queryByTestId("row-skeleton")).toBeNull();
  });

  it("tells the last change in São Paulo time", async () => {
    open({ [LIST]: { status: 200, body: [ONLY_ME] } });

    expect(await screen.findByText("Alterado em 31/12/2026 às 22:05")).toBeInTheDocument();
    expect(await option("Só eu")).toBeChecked();
  });

  it("offers a retry when the switches do not load", async () => {
    open({ [LIST]: FAILED });
    expect(await screen.findByText("Não foi possível carregar os menus.")).toBeInTheDocument();

    signedIn({ [LIST]: LISTED_OFF }, OWNER);
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await option("Desligado")).toBeChecked();
  });

  it("selects the tapped option and disables the group while saving, then keeps the answer without a toast", async () => {
    const { requests } = open({ [SAVE]: SAVED });
    await option("Desligado");
    const release = holdSave();

    await userEvent.click(screen.getByText("Só eu"));

    expect(await option("Só eu")).toBeChecked();
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();

    release();

    expect(await screen.findByText("Alterado em 31/12/2026 às 22:05")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Só eu" })).toBeEnabled());
    expect(screen.getByRole("radio", { name: "Só eu" })).toBeChecked();
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
    const save = requests.find((request) => request.method === "PUT");
    expect(await save?.json()).toEqual({ state: "only-me" });
  });

  it("returns to the previous option and says so when the save fails", async () => {
    open({ [SAVE]: FAILED });
    await option("Desligado");

    await userEvent.click(screen.getByText("Todos"));

    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeInTheDocument();
    expect(await option("Desligado")).toBeChecked();
    expect(await option("Todos")).toBeEnabled();
  });

  it("gives the owner's own session the new access at once", async () => {
    open();
    await option("Desligado");
    expect(screen.getByText("Cartões fechado")).toBeInTheDocument();
    signedIn({ [SAVE]: SAVED }, { ...OWNER, features: ["cards"] });

    await userEvent.click(screen.getByText("Só eu"));

    expect(await screen.findByText("Cartões liberado")).toBeInTheDocument();
  });

  it("keeps the screen and the session when the access does not reload after a save", async () => {
    const { client } = open();
    await option("Desligado");
    const requests = signedIn({ [SAVE]: SAVED, [ME]: FAILED });

    await userEvent.click(screen.getByText("Só eu"));

    expect(await screen.findByText("Alterado em 31/12/2026 às 22:05")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Só eu" })).toBeEnabled());
    expect(requests.some((request) => request.url.endsWith("/api/auth/me"))).toBe(true);
    expect(screen.getByRole("radio", { name: "Só eu" })).toBeChecked();
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
    expect(client.getQueryData(["me"])).toEqual(OWNER);
  });

  it("ends the session when it expired right after a save", async () => {
    const { client } = open();
    await option("Desligado");
    signedIn({ [SAVE]: SAVED, [ME]: { status: 401, body: problem(401, "Entre na sua conta.") } });

    await userEvent.click(screen.getByText("Só eu"));

    await waitFor(() => expect(client.getQueryData(["me"])).toBeNull());
  });
});
