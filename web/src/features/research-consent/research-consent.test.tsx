import { type ReactNode, useState } from "react";

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import legal from "@/config/legal.json";
import { meQuery, SessionGate, SessionProvider } from "@/entities/user/session";
import type { Schemas } from "@/shared/api/client";
import { router, setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, problem } from "@/test/stub-api";

import { ResearchConsent } from "./research-consent";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

type Consent = Schemas["Consent"];

const OFF: Consent = { granted: false, policy_version: null, decided_at: null };
/** 23:30 of the 22nd in São Paulo, already the 23rd in UTC. */
const ON: Consent = { granted: true, policy_version: "2026-12-22", decided_at: "2026-12-23T02:30:00.000Z" };
const OFF_LINE = "Desligado. Seus lançamentos não entram em pesquisas.";
const ON_LINE = "Ligado desde 22/12/2026. Obrigado por contribuir.";
const LOAD_ERROR = "Não deu para ver sua escolha.";
const BIA: Schemas["User"] = { ...ANA, id: "0b8f3c1e-1d53-4a53-8a52-6f3b1f1f7a20", name: "Bia" };
const SAVE_ERROR = "Não deu para salvar. Confira a opção e tente de novo.";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": status >= 400 ? "application/problem+json" : "application/json" },
  });

const failure = () => json(500, problem(500, "Falhou."));

type Server = {
  person: Schemas["User"] | null;
  research: Consent;
  reads: number;
  saves: unknown[];
  read?: () => Promise<Response>;
  save?: () => Promise<Response>;
};

/** A server holding one consent; `read` and `save` replace its answers. */
const serve = (research: Consent) => {
  const server: Server = { person: ANA, research, reads: 0, saves: [] };
  vi.stubGlobal("fetch", async (request: Request) => {
    if (new URL(request.url).pathname === "/api/auth/me")
      return server.person ? json(200, server.person) : json(401, problem(401, "Entre na sua conta."));
    if (request.method === "PUT") {
      const body = await request.json();
      server.saves.push(body);
      if (server.save) return server.save();
      server.research = body.granted ? ON : { ...OFF, decided_at: "2026-12-24T12:00:00.000Z" };
      return json(200, { research: server.research });
    }
    server.reads += 1;
    return server.read ? server.read() : json(200, { research: server.research });
  });
  return server;
};

const showSignedIn = (ui: ReactNode) => renderWithQuery(ui).client.setQueryData(meQuery.queryKey, ANA);

const open = (show: (ui: ReactNode) => unknown = showSignedIn) =>
  show(
    <>
      <ResearchConsent />
      <Toaster />
    </>,
  );

const findSwitch = () => screen.findByRole("switch", { name: "Usar meus lançamentos em estatísticas" });

const setOnline = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  window.dispatchEvent(new Event(online ? "online" : "offline"));
};

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

afterEach(() => setOnline(true));

describe("ResearchConsent", () => {
  it("shows the whole copy in order, before and after the answer", async () => {
    serve(OFF);
    open();

    const card = screen.getByRole("region", { name: "Contribuir com pesquisas" });
    const copy = [
      "Contribuir com pesquisas",
      "Opcional",
      "Ajude a mostrar como as pessoas gastam e guardam dinheiro.",
      "Usar meus lançamentos em estatísticas",
      "Se você ligar",
      "Os valores, os meses e as categorias que já vêm prontas no Soldi podem entrar em estatísticas de grupos.",
      "Essas estatísticas podem ser vendidas ou entregues a empresas e pesquisadores.",
      "Cada grupo tem pelo menos 50 pessoas. São 1.000 se quem recebe já tem clientes próprios.",
      "No máximo, mostramos o estado, o mês e faixas largas de valor. Hoje não perguntamos seu estado.",
      "Seu nome, seu e-mail e os textos que você escreve nunca entram. Isso vale para os nomes que você deu a categorias, contas, cartões e cofrinhos.",
      "Se ficar desligado",
      "O Soldi funciona igual, com tudo o que tem hoje.",
      "Seus lançamentos não entram nessas estatísticas.",
      "Você pode mudar quando quiser. Ao desligar, seus dados não entram em novas estatísticas. As que já foram entregues não têm como voltar.",
    ];
    expect(card.textContent).toBe(copy.join(""));
    await findSwitch();
    expect(card.textContent).toBe([...copy.slice(0, 4), OFF_LINE, ...copy.slice(4)].join(""));
  });

  it("loading: holds the place of the switch and never says Desligado", async () => {
    serve(ON).read = () => new Promise(() => undefined);
    open();
    await settle();

    expect(document.querySelectorAll("[data-slot=skeleton]")).toHaveLength(2);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Desligado/)).not.toBeInTheDocument();
  });

  it("off: the switch is off and described by its line", async () => {
    serve(OFF);
    open();

    const toggle = await findSwitch();
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription(OFF_LINE);
  });

  it("on: says since when, in the São Paulo day", async () => {
    serve(ON);
    open();

    const toggle = await findSwitch();
    expect(toggle).toBeChecked();
    expect(toggle).toHaveAccessibleDescription(ON_LINE);
  });

  it("on without a date: leaves the date out", async () => {
    serve({ ...ON, decided_at: null });
    open();

    expect(await findSwitch()).toHaveAccessibleDescription("Ligado. Obrigado por contribuir.");
  });

  it("saving: shows the new position, disabled, and announces it", async () => {
    serve(OFF).save = () => new Promise(() => undefined);
    open();
    const toggle = await findSwitch();

    await userEvent.click(toggle);

    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
    expect(screen.getByText("Salvando…")).toHaveAttribute("aria-live", "polite");
  });

  it("saved: one tap on, one key off, with no dialog and no toast", async () => {
    const server = serve(OFF);
    open();
    const toggle = await findSwitch();

    await userEvent.click(toggle);
    expect(await screen.findByText(ON_LINE)).toBeInTheDocument();
    expect(toggle).toBeChecked();

    act(() => toggle.focus());
    await userEvent.keyboard(" ");
    expect(await screen.findByText(OFF_LINE)).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
    expect(server.saves).toEqual([
      { granted: true, policy_version: legal.policyVersion },
      { granted: false, policy_version: legal.policyVersion },
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("load error: offers a retry, with no switch and no Desligado", async () => {
    const server = serve(OFF);
    server.read = async () => failure();
    open();

    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Desligado/)).not.toBeInTheDocument();

    server.read = undefined;
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await findSwitch()).not.toBeChecked();
  });

  it("save error: returns to the confirmed answer, says so and reads the choice again", async () => {
    const server = serve(OFF);
    open();
    const toggle = await findSwitch();
    let answerRead: (response: Response) => void = () => undefined;
    server.save = async () => failure();
    server.read = () => new Promise((resolve) => (answerRead = resolve));

    await userEvent.click(toggle);

    expect(await screen.findByText(SAVE_ERROR)).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
    expect(server.reads).toBe(2);
    answerRead(json(200, { research: ON }));
    expect(await screen.findByText(ON_LINE)).toBeInTheDocument();
    expect(toggle).toBeChecked();
  });

  it("save error after leaving the page: still says so and reads the choice again", async () => {
    const server = serve(ON);
    let answerSave: (response: Response) => void = () => undefined;
    server.save = () => new Promise((resolve) => (answerSave = resolve));
    const Page = () => {
      const [left, setLeft] = useState(false);
      return (
        <>
          {!left && <ResearchConsent />}
          <button type="button" onClick={() => setLeft(true)}>
            Sair
          </button>
          <Toaster />
        </>
      );
    };
    showSignedIn(<Page />);
    await userEvent.click(await findSwitch());
    await waitFor(() => expect(server.saves).toHaveLength(1));

    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    answerSave(failure());

    expect(await screen.findByText(SAVE_ERROR)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    await waitFor(() => expect(server.reads).toBe(2));
  });

  it("other account signed in from another tab: sends nothing and reloads the page", async () => {
    const reload = vi.fn();
    const server = serve(OFF);
    open();
    const toggle = await findSwitch();
    vi.stubGlobal("location", { reload });
    server.person = BIA;

    await userEvent.click(toggle);

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    await settle();
    expect(server.saves).toEqual([]);
    expect(toggle).not.toBeChecked();
    expect(screen.queryByText(SAVE_ERROR)).not.toBeInTheDocument();
  });

  it("save error whose new read fails too: shows the load error", async () => {
    const server = serve(OFF);
    open();
    const toggle = await findSwitch();
    server.save = async () => failure();
    server.read = async () => failure();

    await userEvent.click(toggle);

    expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("too many changes: returns with the wait message", async () => {
    const server = serve(ON);
    server.save = async () => json(429, { ...problem(429, "Too many"), type: "urn:soldi:error:rate-limited" });
    open();
    const toggle = await findSwitch();

    await userEvent.click(toggle);

    expect(await screen.findByText("Muitas alterações seguidas. Espere um pouco e tente de novo.")).toBeInTheDocument();
    expect(toggle).toBeChecked();
    await waitFor(() => expect(server.reads).toBe(2));
  });

  it("offline, opening: the load error asks to connect, and only while offline", async () => {
    setOnline(false);
    serve(OFF).read = () => Promise.reject(new TypeError("Failed to fetch"));
    open();

    expect(await screen.findByText("Você está sem internet. Conecte e tente de novo.")).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();

    act(() => setOnline(true));
    expect(screen.getByText(LOAD_ERROR)).toBeInTheDocument();
  });

  it("offline, tapping: changes nothing and sends nothing, then or after the connection returns", async () => {
    const server = serve(OFF);
    open();
    const toggle = await findSwitch();
    act(() => setOnline(false));

    await userEvent.click(toggle);

    expect(await screen.findByText("Você está sem internet. Sua escolha não mudou.")).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();
    act(() => setOnline(true));
    await settle();
    expect(server.saves).toEqual([]);
    expect(toggle).not.toBeChecked();
  });

  it.each([
    { moment: "before the tap", saves: 0 },
    { moment: "while saving", saves: 1 },
  ])("session ended $moment: goes to sign-in without a toast or a second try", async ({ saves }) => {
    router.replace.mockClear();
    setPathname("/ajustes/privacidade");
    const server = serve(OFF);
    server.save = async () => json(401, problem(401, "Entre na sua conta."));
    open((ui) =>
      render(
        <SessionProvider>
          <SessionGate>{ui}</SessionGate>
        </SessionProvider>,
      ),
    );

    const toggle = await findSwitch();
    if (saves === 0) server.person = null;
    await userEvent.click(toggle);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/entrar"));
    await settle();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByText(SAVE_ERROR)).not.toBeInTheDocument();
    expect(server.saves).toHaveLength(saves);
    expect(server.reads).toBe(1);
  });

  it("overflow: the label wraps beside a switch that keeps its size", async () => {
    serve(OFF);
    open();

    const toggle = await findSwitch();
    expect(toggle).toHaveClass("shrink-0");
    expect(screen.getByText("Usar meus lançamentos em estatísticas").parentElement).toHaveClass("min-w-0");
    expect(toggle.closest("label")).toHaveClass("min-h-11", "justify-between");
  });
});
