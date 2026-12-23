import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { router } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, anonymous, problem } from "@/test/stub-api";

import CriarContaPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const fillAndSubmit = async (email: string, password: string, confirmation = password) => {
  await userEvent.type(screen.getByLabelText("E-mail"), email);
  await userEvent.type(screen.getByLabelText("Senha"), password);
  await userEvent.type(screen.getByLabelText("Confirmar senha"), confirmation);
  await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
};

describe("Criar conta", () => {
  it("points to the terms and the privacy policy in a new tab, with nothing to tick", () => {
    anonymous();
    renderWithQuery(<CriarContaPage />);

    const terms = screen.getByRole("link", { name: "Termos de Uso (abre em outra aba)" });
    const policy = screen.getByRole("link", { name: "Política de Privacidade (abre em outra aba)" });
    expect(terms).toHaveAttribute("href", "/termos");
    expect(terms).toHaveAttribute("target", "_blank");
    expect(policy).toHaveAttribute("href", "/privacidade");
    expect(policy).toHaveAttribute("target", "_blank");
    expect(terms.closest("p")).toHaveTextContent(
      "Ao criar a conta, você concorda com os Termos de Uso (abre em outra aba). Veja também como cuidamos dos seus dados na Política de Privacidade (abre em outra aba).",
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("asks for a password of 8 characters or more", async () => {
    const requests = anonymous();
    renderWithQuery(<CriarContaPage />);

    await fillAndSubmit("ana@example.com", "curta");

    expect(await screen.findByText("A senha precisa de pelo menos 8 caracteres.")).toBeInTheDocument();
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  });

  it("flags a mismatched confirmation when leaving the field", async () => {
    anonymous();
    renderWithQuery(<CriarContaPage />);

    await userEvent.type(screen.getByLabelText("Senha"), "segredo123");
    await userEvent.type(screen.getByLabelText("Confirmar senha"), "segredo124");
    await userEvent.tab();

    expect(await screen.findByText("As senhas não conferem.")).toBeInTheDocument();
  });

  it("blocks the request when the confirmation does not match", async () => {
    const requests = anonymous();
    renderWithQuery(<CriarContaPage />);

    await fillAndSubmit("ana@example.com", "segredo123", "segredo124");

    expect(await screen.findByText("As senhas não conferem.")).toBeInTheDocument();
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
  });

  it("creates the account and starts onboarding", async () => {
    const requests = anonymous({
      "POST /api/auth/sign-up": { status: 201, body: { ...ANA, onboarded: false, tour_seen: false } },
    });
    renderWithQuery(<CriarContaPage />);

    await fillAndSubmit("ana@example.com", "segredo123");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/onboarding"));
    expect(localStorage.getItem("soldi-signed-in")).not.toBeNull();
    const signUp = requests.find((request) => request.method === "POST");
    expect(await signUp?.json()).toEqual({ email: "ana@example.com", password: "segredo123" });
  });

  it.each([
    [409, "Este e-mail já tem conta. Entre com ele."],
    [429, "Muitas tentativas. Espere um pouco e tente de novo."],
    [500, "Não foi possível criar a conta. Tente de novo."],
  ])("explains a %i inline", async (status, message) => {
    anonymous({ "POST /api/auth/sign-up": { status, body: problem(status, "x") } });
    renderWithQuery(<CriarContaPage />);

    await fillAndSubmit("ana@example.com", "segredo123");

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("puts the server's field error under the field", async () => {
    anonymous({
      "POST /api/auth/sign-up": {
        status: 422,
        body: { ...problem(422, "Invalid."), errors: [{ field: "email", message: "E-mail inválido." }] },
      },
    });
    renderWithQuery(<CriarContaPage />);

    await fillAndSubmit("ana@example.com", "segredo123");

    expect(await screen.findByText("E-mail inválido.")).toBeInTheDocument();
  });
});
