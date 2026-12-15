import type { ReactNode } from "react";

import { DefaultPalette } from "@/features/pick-palette/default-palette";
import { HeroFrame } from "@/shared/ui/hero-frame";

const AuthLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
  <HeroFrame>
    <DefaultPalette />
    {children}
  </HeroFrame>
);

export default AuthLayout;
