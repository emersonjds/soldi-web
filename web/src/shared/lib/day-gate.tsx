"use client";

import { Fragment, type ReactNode, useEffect, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import { todayISO } from "./date";

const CHECK_MS = 1000;

export const isDialogOpen = () => document.querySelector("[role=dialog], [role=alertdialog]") !== null;

const isBusy = () => isDialogOpen() || (document.activeElement?.matches("input, textarea") ?? false);

/** Restarts its screens and refetches once the calendar day changes; React Compiler keeps the day a screen first read. */
export const DayGate = ({ children }: { children: ReactNode }) => {
  const client = useQueryClient();
  const [day, setDay] = useState(() => todayISO());

  useEffect(() => {
    const check = () => {
      const today = todayISO();
      if (today === day || isBusy()) return;
      setDay(today);
      void client.invalidateQueries();
    };
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [client, day]);

  return <Fragment key={day}>{children}</Fragment>;
};
