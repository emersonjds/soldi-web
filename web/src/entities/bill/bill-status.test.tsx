import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BILLS_OF_MONTH } from "@/test/stub-api";

import { BillStatus } from "./bill-status";

const [POWER, RENT] = BILLS_OF_MONTH;

const status = (bill = RENT, busy = false, scheduledFor?: string) => {
  const onPay = vi.fn();
  const onUnpay = vi.fn();
  render(
    <BillStatus
      bill={bill}
      label={bill.name}
      onPay={onPay}
      onUnpay={onUnpay}
      busy={busy}
      scheduledFor={scheduledFor}
    />,
  );
  return { onPay, onUnpay };
};

describe("BillStatus", () => {
  it("pays an open bill from the Pagar pill, a 44 px target at every width", async () => {
    const { onPay } = status();
    const pill = screen.getByRole("button", { name: "Pagar Aluguel Residencial" });
    expect(pill).toHaveTextContent("Pagar");
    expect(pill).toHaveClass("min-h-11");
    expect(pill).not.toHaveClass("lg:hidden");
    await userEvent.click(pill);
    expect(onPay).toHaveBeenCalledOnce();
  });

  it("shows a Pago badge on desktop and a pressed ✓ Pago toggle on mobile that undoes", async () => {
    const { onUnpay } = status({ ...RENT, paid: true });
    expect(screen.getByText("Pago", { exact: true })).toHaveClass("hidden", "lg:inline-flex", "bg-income-soft");
    const toggle = screen.getByRole("button", { name: "Pago, Aluguel Residencial: não paguei" });
    expect(toggle).toHaveTextContent("✓ Pago");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(toggle).toHaveClass("lg:hidden", "min-h-11");
    await userEvent.click(toggle);
    expect(onUnpay).toHaveBeenCalledOnce();
  });

  it("keeps a paid variable bill's and a fatura's toggle named Pago, with no não paguei (SOL-186)", () => {
    status({ ...RENT, paid: true, variable: true });
    expect(screen.getByRole("button", { name: "Pago, Aluguel Residencial" })).toHaveTextContent("✓ Pago");
  });

  it("shows a red Vencido badge on desktop and a Vencido button that pays on mobile", async () => {
    const { onPay } = status(POWER);
    expect(screen.getByText("Vencido", { selector: "span.hidden" })).toHaveClass("lg:inline-flex", "bg-expense");
    const button = screen.getByRole("button", { name: "Pagar Luz (Enel), vencida" });
    expect(button).toHaveTextContent("Vencido");
    expect(button).toHaveClass("lg:hidden");
    await userEvent.click(button);
    expect(onPay).toHaveBeenCalledOnce();
  });

  it("disables every control while a payment is on its way", () => {
    status(RENT, true);
    expect(screen.getByRole("button", { name: "Pagar Aluguel Residencial" })).toBeDisabled();
  });

  it("reads a payment dated ahead as Marcada, with an icon, never Pago, and still undoes it", async () => {
    const { onUnpay } = status({ ...RENT, paid: true, payment_date: "2027-01-04" }, false, "04/01");
    expect(screen.queryByText(/Pago/)).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Marcada para 04/01, Aluguel Residencial: desmarcar" });
    expect(toggle).toHaveTextContent("");
    expect(toggle).toHaveClass("min-w-11", "lg:hidden");
    expect(screen.getByText("Marcada", { selector: "span.hidden" })).toHaveClass("lg:inline-flex");
    expect(toggle.querySelector("svg")).toBeInTheDocument();
    await userEvent.click(toggle);
    expect(onUnpay).toHaveBeenCalledOnce();
  });
});
