"use client";

import { type ReactNode, useId, useRef, useState, useSyncExternalStore } from "react";

import { ResponsiveSheet } from "@/shared/ui/responsive-sheet";

const SEEN_KEY = "soldi-ledger-views-intro";
const BODY = "Veja seus lançamentos do jeito que preferir. Dá para trocar quando quiser, no topo de Lançamentos.";

/** Storage throws a SecurityError when the browser blocks site data; it then reads as seen, so the intro never nags. */
const storedSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return true;
  }
};
const storeSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Seen for this visit only.
  }
};
const subscribeNever = () => () => undefined;
const SKETCH_COLUMNS = ["entrada", "saida", "diario", "saldo"];
const SKETCH_ROWS = ["header", "first", "second", "third"];

/** SOL-271: opens by itself once per device when `ready`, and again on `show`. */
export const useViewsIntro = (ready: boolean) => {
  const stored = useSyncExternalStore(subscribeNever, storedSeen, () => true);
  const [dismissed, setDismissed] = useState(false);
  const [shown, setShown] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  return {
    open: shown || (ready && !stored && !dismissed),
    show: (from: HTMLElement) => {
      trigger.current = from;
      setShown(true);
    },
    dismiss: () => {
      storeSeen();
      setDismissed(true);
      setShown(false);
    },
    /** Radix's Dialog returns focus to its own trigger only, and this one opens without one. */
    returnFocus: (event: Event) => {
      if (!trigger.current) return;
      event.preventDefault();
      trigger.current.focus();
      trigger.current = null;
    },
  };
};

const ListaSketch = () => (
  <div aria-hidden className="bg-muted flex h-20 flex-col gap-1.5 rounded-lg p-2">
    <div className="bg-border h-2 w-1/2 rounded-full" />
    {[0, 1].map((row) => (
      <div key={row} className="flex items-center gap-1.5">
        <div className="bg-primary/30 size-3 rounded-full" />
        <div className="bg-border h-1.5 flex-1 rounded-full" />
        <div className="bg-primary/40 h-1.5 w-4 rounded-full" />
      </div>
    ))}
    <div className="bg-border h-2 w-1/3 rounded-full" />
  </div>
);

const PlanilhaSketch = () => (
  <div aria-hidden className="bg-muted grid h-20 grid-cols-4 gap-0.5 rounded-lg p-2">
    {SKETCH_ROWS.flatMap((row) =>
      SKETCH_COLUMNS.map((column) => (
        <div
          key={`${row}-${column}`}
          className={row === "header" ? "bg-primary/40 rounded-sm" : "bg-border/80 rounded-sm"}
        />
      )),
    )}
  </div>
);

const Option = ({
  name,
  action,
  text,
  sketch,
  onChoose,
}: {
  name: string;
  action: string;
  text: string;
  sketch: ReactNode;
  onChoose: () => void;
}) => {
  const textId = useId();
  return (
    <button
      type="button"
      aria-label={action}
      aria-describedby={textId}
      onClick={onChoose}
      className="bg-card hover:border-primary focus-visible:ring-ring flex min-h-11 flex-col gap-2 rounded-2xl border p-3 text-left focus-visible:ring-2 focus-visible:outline-none"
    >
      {sketch}
      <span className="font-semibold">{name}</span>
      <span id={textId} className="text-muted-foreground text-sm">
        {text}
      </span>
      <span className="bg-primary text-primary-foreground mt-auto flex min-h-11 items-center justify-center rounded-xl px-4 text-base font-medium">
        {action}
      </span>
    </button>
  );
};

type LedgerViewsIntroProps = {
  open: boolean;
  onDismiss: () => void;
  onChoose: (planilha: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
};

export const LedgerViewsIntro = ({ open, onDismiss, onChoose, onCloseAutoFocus }: LedgerViewsIntroProps) => {
  const choose = (planilha: boolean) => {
    onChoose(planilha);
    onDismiss();
  };
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={(next) => !next && onDismiss()}
      title="Lista ou planilha: você escolhe"
      description={BODY}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <p aria-hidden className="text-muted-foreground -mt-4">
        {BODY}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Option
          name="Lista"
          action="Ver em lista"
          text="Cada lançamento agrupado por dia, com filtros por tipo."
          sketch={<ListaSketch />}
          onChoose={() => choose(false)}
        />
        <Option
          name="Planilha"
          action="Ver em planilha"
          text="O mês inteiro em colunas: Entrada, Saída, Diário e Saldo, como numa planilha."
          sketch={<PlanilhaSketch />}
          onChoose={() => choose(true)}
        />
      </div>
    </ResponsiveSheet>
  );
};
