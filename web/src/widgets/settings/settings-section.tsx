"use client";

import type { ReactNode } from "react";

import { type LucideIcon, TrendingUp } from "lucide-react";

import { useSettings } from "@/entities/settings/settings-query";
import { cn } from "@/lib/utils";
import type { Schemas } from "@/shared/api/client";
import { PageError } from "@/shared/ui/page-state";

type SectionProps = {
  id: string;
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  danger?: boolean;
  children: ReactNode;
};

export const SettingsSection = ({ id, icon: Icon, title, subtitle, badge, danger, children }: SectionProps) => (
  <section
    id={id}
    aria-labelledby={`${id}-title`}
    className="bg-card flex scroll-mt-24 flex-col gap-6 rounded-2xl p-4 shadow-sm lg:p-6"
  >
    <header className="flex flex-wrap items-start gap-3">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          danger ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 id={`${id}-title`} className="text-lg leading-6 font-bold">
          {title}
        </h2>
        {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
      </div>
      {badge}
    </header>
    {children}
  </section>
);

export const SettingsCard = ({ children }: { children: ReactNode }) => (
  <div className="bg-card flex flex-col gap-6 rounded-2xl p-4 shadow-sm lg:p-6">{children}</div>
);

export const LiveBadge = () => (
  <span className="bg-secondary text-primary flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold">
    <TrendingUp aria-hidden className="size-3.5" />
    Projeção em tempo real
  </span>
);

export const WithSettings = ({ children }: { children: (settings: Schemas["Settings"]) => ReactNode }) => {
  const settings = useSettings();
  if (settings.isError)
    return <PageError message="Não foi possível carregar os ajustes." onRetry={() => settings.refetch()} />;
  return settings.data ? children(settings.data) : null;
};
