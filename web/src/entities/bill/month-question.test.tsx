import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/shared/api/client";
import { BILLS_OF_MONTH } from "@/test/stub-api";

import { askMonth, MonthQuestion, PaidMonthNote, paymentRefusal } from "./month-question";

const DECEMBER = "2026-12-28";
const JANUARY = { ...BILLS_OF_MONTH[1], due_date: "2027-01-28" };
const NOVEMBER = { ...BILLS_OF_MONTH[1], due_date: "2026-11-28" };

describe("askMonth", () => {
  it("asks nothing inside the bill's own month or when the other month does not owe it", () => {
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2026-12-30", other: undefined })).toBeNull();
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2027-01-04", other: undefined })).toBeNull();
    expect(askMonth({ mode: "edit", dueDate: DECEMBER, date: "2026-12-01", other: NOVEMBER })).toBeNull();
  });

  it("asks in Pagar only for a later month, with the row's month preselected even when the other is nearer", () => {
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2026-11-27", other: NOVEMBER })).toBeNull();
    expect(askMonth({ mode: "pay", dueDate: DECEMBER, date: "2027-01-27", other: JANUARY })).toEqual({
      options: [
        { month: "2026-12", label: "dezembro", settled: undefined },
        { month: "2027-01", label: "janeiro", settled: undefined },
      ],
      month: "2026-12",
    });
  });

  it.each([
    ["2027-01-04", JANUARY, "2026-12"],
    ["2027-01-27", JANUARY, "2027-01"],
    ["2026-11-27", NOVEMBER, "2026-11"],
    ["2026-11-13", { ...NOVEMBER, due_date: "2026-11-01" }, "2026-11"],
  ])("preselects in Editar the month due nearest %s", (date, other, month) => {
    expect(askMonth({ mode: "edit", dueDate: DECEMBER, date, other })?.month).toBe(month);
  });

  it("keeps the stored month on a tie in Editar and lists the earlier month first", () => {
    const question = askMonth({
      mode: "edit",
      dueDate: "2026-12-10",
      date: "2026-11-25",
      other: { ...NOVEMBER, due_date: "2026-11-10" },
    });
    expect(question?.month).toBe("2026-12");
    expect(question?.options.map(({ month }) => month)).toEqual(["2026-11", "2026-12"]);
  });

  it("follows the chosen month until it leaves the options or is settled", () => {
    const pay = { mode: "pay", dueDate: DECEMBER, date: "2027-01-04", chosen: "2027-01" } as const;
    expect(askMonth({ ...pay, other: JANUARY })?.month).toBe("2027-01");
    expect(askMonth({ ...pay, chosen: "2027-03", other: JANUARY })?.month).toBe("2026-12");
    expect(askMonth({ ...pay, other: { ...JANUARY, paid: true } })?.month).toBe("2026-12");
  });

  it("never preselects a paid or skipped month, and paid wins over skipped", () => {
    const edit = { mode: "edit", dueDate: DECEMBER, date: "2027-01-27" } as const;
    const settled = (row: Partial<typeof JANUARY>) => askMonth({ ...edit, other: { ...JANUARY, ...row } });
    expect(settled({ skipped: true })?.options[1].settled).toBe("fora do saldo");
    expect(settled({ paid: true, skipped: true })?.options[1].settled).toBe("já paga");
    expect(settled({ skipped: true })?.month).toBe("2026-12");
    const scheduled = settled({ paid: true, payment_date: "2099-01-04" });
    expect(scheduled?.options[1].settled).toBe("já marcada");
    expect(scheduled?.month).toBe("2026-12");
  });

  it("names the year of a month a year or more away", () => {
    const far = askMonth({
      mode: "pay",
      dueDate: DECEMBER,
      date: "2027-12-04",
      other: { ...JANUARY, due_date: "2027-12-28" },
    });
    expect(far?.options.map(({ label }) => label)).toEqual(["dezembro", "dezembro de 2027"]);
  });
});

describe("PaidMonthNote", () => {
  it("keeps one status region mounted and says the month out loud only when the date already shows it", () => {
    const note = (month?: string) => <PaidMonthNote kind="conta" month={month} date="2027-01-04" />;
    const { rerender } = render(note());
    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();
    rerender(note("2027-01"));
    expect(region).toHaveTextContent("Paga a conta de janeiro. O dinheiro sai em 04/01/2027.");
    expect(region).toHaveClass("sr-only");
    rerender(note("2026-12"));
    expect(region).toHaveTextContent("Paga a conta de dezembro");
    expect(region).not.toHaveClass("sr-only");
  });
});

describe("MonthQuestion", () => {
  const options = [
    { month: "2026-12", label: "dezembro" },
    { month: "2027-01", label: "janeiro" },
    { month: "2027-02", label: "fevereiro", settled: "já paga" as const },
  ];

  it("asks with 44 px chips, one pressed, and tells the choice", async () => {
    const onChoose = vi.fn();
    render(<MonthQuestion kind="conta" options={options} chosen="2026-12" onChoose={onChoose} />);
    expect(screen.getByRole("group", { name: "Esta conta é de qual mês?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "dezembro" })).toHaveAttribute("aria-pressed", "true");
    const january = screen.getByRole("button", { name: "janeiro" });
    expect(january).toHaveAttribute("aria-pressed", "false");
    expect(january).toHaveClass("min-h-11");
    await userEvent.click(january);
    expect(onChoose).toHaveBeenCalledExactlyOnceWith("2027-01");
  });

  it("leaves a settled month out of the keyboard's reach, with its reason, and words a fatura", async () => {
    const onChoose = vi.fn();
    render(<MonthQuestion kind="fatura" options={options} chosen="2026-12" onChoose={onChoose} />);
    expect(screen.getByRole("group", { name: "Esta fatura é de qual mês?" })).toBeInTheDocument();
    const paid = screen.getByRole("button", { name: "fevereiro · já paga" });
    expect(paid).toBeDisabled();
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "janeiro" })).toHaveFocus();
    await userEvent.tab();
    expect(paid).not.toHaveFocus();
    await userEvent.click(paid);
    expect(onChoose).not.toHaveBeenCalled();
  });
});

describe("paymentRefusal", () => {
  const fatura = { kind: "fatura", month: "novembro", openingDate: undefined } as const;
  const refusal = (message: string) =>
    new ApiError(422, "Server words.", [{ field: "bill_month", message }], "urn:soldi:error:validation");

  it("says a fatura with nothing to pay has nothing to pay, in its own words", () => {
    expect(paymentRefusal(refusal("this fatura has nothing to pay"), fatura)).toBe("Essa fatura não tem nada a pagar.");
  });

  it("leaves any other field's refusal to the screen", () => {
    expect(paymentRefusal(refusal("must be a month"), fatura)).toBeUndefined();
  });
});
