import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryProvider } from "@/shared/lib/query-client";

/** The app and auth routes share these providers; the landing at `/` stays outside them so it ships none of their JS (SOL-261). */
const SiteLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
  <TooltipProvider>
    <QueryProvider>{children}</QueryProvider>
    <Toaster offset={{ bottom: "var(--toast-bottom)" }} mobileOffset={{ bottom: "var(--tabbar-space)" }} />
  </TooltipProvider>
);

export default SiteLayout;
