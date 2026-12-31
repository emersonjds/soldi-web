import type { ReactNode } from "react";

import { SessionGate } from "@/entities/user/session";
import { AppTheme } from "@/shared/lib/theme";

const AppLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
  <>
    <AppTheme />
    <SessionGate>{children}</SessionGate>
  </>
);

export default AppLayout;
