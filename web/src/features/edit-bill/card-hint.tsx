"use client";

import { useEffect, useRef, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { billsQuery } from "@/entities/bill/bill-queries";
import { categoriesQuery } from "@/entities/category/categories-query";
import type { Schemas } from "@/shared/api/client";
import { isDialogOpen } from "@/shared/lib/day-gate";
import { onItemSaved, type SavedItem } from "@/shared/lib/saved-item";
import { plain } from "@/shared/lib/text";

import { EditBillSheet } from "./edit-bill-sheet";

const TOAST_ID = "card-hint";
const CHECK_MS = 250;

const button = "h-11! flex-1 justify-center text-sm! focus-visible:outline-2 focus-visible:outline-ring";

const inCardGroup = (categories: Schemas["Category"][], id?: string | null) => {
  const category = categories.find((each) => each.id === id);
  const group = categories.find((each) => each.id === category?.parent_id) ?? category;
  return Boolean(group?.is_card_group);
};

/** SOL-298: after a conta or subcategory lands in the card group, offers to register it as a card. */
export const CardHint = () => {
  const client = useQueryClient();
  const [waiting, setWaiting] = useState<SavedItem>();
  const [cardName, setCardName] = useState("");
  const [open, setOpen] = useState(false);
  const focusedBefore = useRef<Element>(null);

  useEffect(() => {
    const consider = async (item: SavedItem) => {
      const categories = client.getQueryData(categoriesQuery.queryKey) ?? [];
      if (!inCardGroup(categories, item.groupId) || inCardGroup(categories, item.previousGroupId)) return;
      const bills = await client.fetchQuery(billsQuery()).catch(() => undefined);
      const isCard = bills?.some((bill) => bill.closing_day != null && plain(bill.name) === plain(item.name));
      if (bills && !isCard) setWaiting(item);
    };
    const stop = onItemSaved((item) => void consider(item));
    return () => {
      stop();
      toast.dismiss(TOAST_ID);
    };
  }, [client]);

  // An open sheet traps the focus and would cover the toast.
  useEffect(() => {
    if (!waiting) return;
    const { name, hasAmount } = waiting;
    const show = () => {
      if (isDialogOpen()) return;
      setWaiting(undefined);
      toast(`${name} é um cartão de crédito?`, {
        id: TOAST_ID,
        description: `Cadastre como cartão para juntar as compras numa fatura.${hasAmount ? " Depois, pare a conta antiga." : ""}`,
        duration: Number.POSITIVE_INFINITY,
        classNames: {
          toast: "flex-wrap",
          content: "basis-full! wrap-anywhere",
          actionButton: button,
          cancelButton: button,
        },
        action: {
          label: "Cadastrar cartão",
          onClick: (event) => {
            // Sonner gives the focus back on blur, and would take it from a sheet already open.
            event.currentTarget.blur();
            focusedBefore.current = document.activeElement;
            setCardName(name);
            setOpen(true);
          },
        },
        cancel: { label: "Agora não", onClick: () => undefined },
      });
    };
    const timer = setInterval(show, CHECK_MS);
    return () => clearInterval(timer);
  }, [waiting]);

  return (
    <EditBillSheet
      card
      cardName={cardName}
      open={open}
      onOpenChange={setOpen}
      onCloseAutoFocus={(event) => {
        if (!(focusedBefore.current instanceof HTMLElement)) return;
        event.preventDefault();
        focusedBefore.current.focus();
      }}
    />
  );
};
