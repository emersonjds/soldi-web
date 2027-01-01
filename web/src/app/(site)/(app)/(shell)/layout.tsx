import type { ReactNode } from "react";

import { DayGate } from "@/shared/lib/day-gate";
import { AppShell } from "@/widgets/app-shell/app-shell";

const ShellLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
  <DayGate>
    <AppShell>{children}</AppShell>
  </DayGate>
);

export default ShellLayout;
