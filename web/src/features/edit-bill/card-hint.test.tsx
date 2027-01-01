import { useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { describe, expect, it } from "vitest";

import { useBills, useCreateBill, useUpdateBill } from "@/entities/bill/bill-queries";
import { categoriesQuery, useCreateCategory, useUpdateCategory } from "@/entities/category/categories-query";
import type { Schemas } from "@/shared/api/client";
import { ResponsiveSheet } from "@/shared/ui/responsive-sheet";
import { renderWithQuery } from "@/test/render";
import { ALUGUEL, BILL_ALUGUEL, problem, stubApi } from "@/test/stub-api";

import { CardHint } from "./card-hint";

const GROUP: Schemas["Category"] = {
  ...ALUGUEL,
  id: "card-group",
  name: "Cartão",
  parent_id: null,
  is_card_group: true,
};
const PORTO: Schemas["Category"] = { ...ALUGUEL, id: "porto", name: "Porto", parent_id: GROUP.id };
const HOME: Schemas["Category"] = { ...ALUGUEL, id: "home", name: "Casa", parent_id: null };
const LOOSE: Schemas["Category"] = { ...ALUGUEL, id: "loose", name: "C6", parent_id: HOME.id };

const CONTA: Schemas["Bill"] = { ...BILL_ALUGUEL, id: "conta", name: "C6", category_id: HOME.id };
const CARD: Schemas["Bill"] = {
  ...BILL_ALUGUEL,
  id: "card",
  name: "Itaú",
  amount: null,
  closing_day: 3,
  category_id: GROUP.id,
};

const QUESTION = /C6 é um cartão de crédito\?/;
const WHY = "Cadastre como cartão para juntar as compras numa fatura.";
const STOP = /Depois, pare a conta antiga\./;

type Saves = {
  createBill: ReturnType<typeof useCreateBill>;
  updateBill: ReturnType<typeof useUpdateBill>;
  createCategory: ReturnType<typeof useCreateCategory>;
  updateCategory: ReturnType<typeof useUpdateCategory>;
};

const Screen = ({ save, sheetOpen }: { save: (saves: Saves) => void; sheetOpen: boolean }) => {
  const saves = {
    createBill: useCreateBill(),
    updateBill: useUpdateBill(),
    createCategory: useCreateCategory(),
    updateCategory: useUpdateCategory(),
  };
  const [open, setOpen] = useState(sheetOpen);
  const ready = [useBills().isSuccess, useQuery(categoriesQuery).isSuccess].every(Boolean);
  const settled = Object.values(saves).some(({ isSuccess, isError }) => isSuccess || isError);
  return (
    <>
      <button type="button" disabled={!ready} onClick={() => save(saves)}>
        Salvar
      </button>
      {settled && <p>Salvo</p>}
      <ResponsiveSheet open={open} onOpenChange={setOpen} title="Lançar" description="Lançar">
        <button type="button" onClick={() => save(saves)}>
          Salvar na folha
        </button>
      </ResponsiveSheet>
      <CardHint />
      <Toaster />
    </>
  );
};

const open = (
  save: (saves: Saves) => void,
  replies: Parameters<typeof stubApi>[0] = {},
  { bills = [CONTA, CARD], sheetOpen = false } = {},
) => {
  const requests = stubApi({
    "GET /api/categories": { status: 200, body: [GROUP, PORTO, HOME, LOOSE] },
    "GET /api/bills": { status: 200, body: bills },
    ...replies,
  });
  renderWithQuery(<Screen save={save} sheetOpen={sheetOpen} />);
  return requests;
};

const pressSave = async () => {
  await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
  await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
};

const createConta = ({ createBill }: Saves) => createBill.mutate({ name: "C6", due_day: 10, category_id: GROUP.id });
const createSub = ({ createCategory }: Saves) =>
  createCategory.mutate({ name: "C6", kind: "bill", icon: "card", parent_id: GROUP.id });

const conta = (patch: Partial<Schemas["Bill"]> = {}) => ({
  "POST /api/bills": { status: 201, body: { ...CONTA, id: "new", category_id: GROUP.id, ...patch } },
});
const sub = (patch: Partial<Schemas["Category"]> = {}) => ({
  "POST /api/categories": { status: 201, body: { ...LOOSE, id: "new", parent_id: GROUP.id, ...patch } },
});

const expectNoHint = async () => {
  await screen.findByText("Salvo");
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(screen.queryByText(/é um cartão de crédito/)).not.toBeInTheDocument();
};

describe("CardHint (SOL-298)", () => {
  it("offers a card for a new subcategory of the card group, with nothing about the old conta", async () => {
    open(createSub, sub());
    await pressSave();

    expect(await screen.findByText(QUESTION)).toBeInTheDocument();
    expect(screen.getByText(WHY)).toBeInTheDocument();
    expect(screen.queryByText(STOP)).not.toBeInTheDocument();
  });

  it("says to stop the old conta when the new one has a value", async () => {
    open(createConta, conta());
    await pressSave();

    expect(await screen.findByText(STOP)).toBeInTheDocument();
  });

  it("leaves that sentence out for a conta without a value, also under a subcategory of the group", async () => {
    open(createConta, conta({ amount: null, category_id: PORTO.id }));
    await pressSave();

    expect(await screen.findByText(QUESTION)).toBeInTheDocument();
    expect(screen.queryByText(STOP)).not.toBeInTheDocument();
  });

  it("offers a card when an edit moves a conta into the group", async () => {
    open(({ updateBill }) => updateBill.mutate({ id: CONTA.id, category_id: PORTO.id }), {
      "PATCH /api/bills/conta": { status: 200, body: { ...CONTA, category_id: PORTO.id } },
    });
    await pressSave();

    expect(await screen.findByText(QUESTION)).toBeInTheDocument();
  });

  it("offers a card when an edit moves a subcategory into the group", async () => {
    open(({ updateCategory }) => updateCategory.mutate({ id: LOOSE.id, parent_id: GROUP.id }), {
      "PATCH /api/categories/loose": { status: 200, body: { ...LOOSE, parent_id: GROUP.id } },
    });
    await pressSave();

    expect(await screen.findByText(QUESTION)).toBeInTheDocument();
  });

  it.each<[string, (saves: Saves) => void, Parameters<typeof stubApi>[0], Schemas["Bill"][]?]>([
    ["a card", createConta, conta({ closing_day: 3, amount: null })],
    ["a conta elsewhere", createConta, conta({ category_id: HOME.id })],
    ["a subcategory elsewhere", createSub, sub({ parent_id: HOME.id })],
    ["a refused save", createConta, { "POST /api/bills": { status: 422, body: problem(422, "não") } }],
    ["a name a card has, whatever its case and accents", createConta, conta({ name: "ITAU" })],
    [
      "an edit inside the group",
      ({ updateBill }) => updateBill.mutate({ id: CONTA.id, category_id: PORTO.id }),
      { "PATCH /api/bills/conta": { status: 200, body: { ...CONTA, category_id: PORTO.id } } },
      [{ ...CONTA, category_id: GROUP.id }],
    ],
    [
      "a subcategory already in the group",
      ({ updateCategory }) => updateCategory.mutate({ id: PORTO.id, name: "C6" }),
      { "PATCH /api/categories/porto": { status: 200, body: { ...PORTO, name: "C6" } } },
    ],
  ])("stays quiet for %s", async (_case, save, replies, bills) => {
    open(save, replies, { bills });
    await pressSave();

    await expectNoHint();
  });

  it("closes on Agora não and writes nothing more", async () => {
    const requests = open(createSub, sub());
    await pressSave();
    await userEvent.click(await screen.findByRole("button", { name: "Agora não" }));

    await waitFor(() => expect(screen.queryByText(QUESTION)).not.toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(requests.filter(({ method }) => method !== "GET")).toHaveLength(1);
  });

  it("opens the new card with the name filled in by keyboard, and gives the focus back on close", async () => {
    open(createSub, sub());
    await pressSave();
    const register = await screen.findByRole("button", { name: "Cadastrar cartão" });
    while (document.activeElement !== register) {
      await userEvent.tab();
      expect(document.body).not.toHaveFocus();
    }
    await userEvent.keyboard("{Enter}");

    const sheet = await screen.findByRole("dialog", { name: "Novo cartão" });
    expect(within(sheet).getByLabelText("Nome")).toHaveValue("C6");
    await waitFor(() => expect(screen.queryByText(QUESTION)).not.toBeInTheDocument());
    expect(sheet.contains(document.activeElement)).toBe(true);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toHaveFocus());
  });

  it("waits for the sheet around the save to close", async () => {
    open(createSub, sub(), { sheetOpen: true });
    await waitFor(() => expect(screen.getByText("Salvar")).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Salvar na folha" }));
    await expectNoHint();

    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(await screen.findByText(QUESTION)).toBeInTheDocument();
  });
});
