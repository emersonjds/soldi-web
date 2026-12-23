"use client";

import { type ReactNode, useEffect } from "react";

import { ChevronLeft, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ResponsiveSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  eyebrow?: ReactNode;
  /** Read by screen readers only, unless `showDescription`. */
  description: string;
  showDescription?: boolean;
  children: ReactNode;
  /** Given: a `Voltar` button top-left, and Esc calls it instead of closing. */
  onBack?: () => void;
  /** Radix's: `preventDefault()` and focus another element than the one focused before opening. */
  onCloseAutoFocus?: (event: Event) => void;
  /** From 1024px the dialog is 560px, Stitch's Lançar modal, instead of 512px. */
  wide?: boolean;
};

export const ResponsiveSheet = ({
  open,
  onOpenChange,
  title,
  eyebrow,
  description,
  showDescription = false,
  children,
  onBack,
  onCloseAutoFocus,
  wide = false,
}: ResponsiveSheetProps) => {
  // A toast would sit over the sheet's rows; an undo toast is dismissed, which commits it.
  useEffect(() => {
    if (open) toast.dismiss();
  }, [open]);
  const close = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Fechar"
      className="absolute top-3 right-3 size-11 rounded-full"
      onClick={() => onOpenChange(false)}
    >
      <X className="size-5" />
    </Button>
  );
  const back = onBack && (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Voltar"
      className="absolute top-3 left-3 size-11 rounded-full"
      onClick={onBack}
    >
      <ChevronLeft className="size-5" />
    </Button>
  );
  const escapeBack = (event: KeyboardEvent) => {
    if (!onBack) return;
    event.preventDefault();
    onBack();
  };
  const heading = cn("pr-12 text-[22px] leading-7 font-bold", onBack && "pl-12");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={escapeBack}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "flex max-h-[90dvh] max-w-lg [scrollbar-width:none] flex-col gap-6 overflow-y-auto rounded-3xl px-8 pt-8 pb-(--sheet-pb) [--sheet-pb:--spacing(8)] has-data-[slot=responsive-sheet-footer]:scroll-pb-[calc(var(--sheet-pb)+7.5rem)] has-data-[slot=responsive-sheet-footer]:pb-0 sm:max-w-lg [&::-webkit-scrollbar]:hidden",
          "max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:mx-auto max-lg:max-h-[92dvh] max-lg:translate-none max-lg:rounded-b-none max-lg:border-t max-lg:bg-clip-padding max-lg:px-4 max-lg:pt-6 max-lg:[box-shadow:var(--shadow-lg)] max-lg:[--sheet-pb:calc(1.5rem+env(safe-area-inset-bottom))] max-lg:has-data-[slot=amount-keypad]:scroll-pb-[calc(var(--sheet-pb)+23.5rem)]! max-lg:**:data-[slot=command-item]:rounded-xl!",
          "max-lg:data-open:zoom-in-100 max-lg:data-open:slide-in-from-bottom-10 max-lg:data-closed:zoom-out-100 max-lg:data-closed:slide-out-to-bottom-10 max-lg:transition max-lg:duration-200 max-lg:ease-in-out",
          wide && "lg:max-w-[560px]",
        )}
      >
        {eyebrow}
        <DialogTitle className={heading}>{title}</DialogTitle>
        <DialogDescription
          className={showDescription ? "text-muted-foreground -mt-4 text-sm max-lg:sr-only" : "sr-only"}
        >
          {description}
        </DialogDescription>
        {back}
        {close}
        {children}
      </DialogContent>
    </Dialog>
  );
};

/** The form's last child, so Enter still submits. */
export const ResponsiveSheetFooter = ({ children }: { children: ReactNode }) => (
  <div
    data-slot="responsive-sheet-footer"
    className="border-border/60 bg-popover sticky bottom-0 z-10 flex flex-col gap-2 border-t pt-3 pb-(--sheet-pb)"
  >
    {children}
  </div>
);
