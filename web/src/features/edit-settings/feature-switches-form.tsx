"use client";

import { toast } from "sonner";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useFeatureSwitches, useSwitchFeature } from "@/entities/user/feature-switches";
import type { Schemas } from "@/shared/api/client";
import { PageError, SkeletonRows } from "@/shared/ui/page-state";

const FEATURE_LABEL: Record<Schemas["Feature"], string> = { cards: "Cartões" };

const STATES: { state: Schemas["FeatureState"]; label: string }[] = [
  { state: "off", label: "Desligado" },
  { state: "only-me", label: "Só eu" },
  { state: "everyone", label: "Todos" },
];

const SAO_PAULO = { timeZone: "America/Sao_Paulo" };
const dayLabel = new Intl.DateTimeFormat("pt-BR", SAO_PAULO);
const timeLabel = new Intl.DateTimeFormat("pt-BR", { ...SAO_PAULO, hour: "2-digit", minute: "2-digit" });

const lastChange = (changedAt: string | null) => {
  if (!changedAt) return "Nunca alterado";
  const changed = new Date(changedAt);
  return `Alterado em ${dayLabel.format(changed)} às ${timeLabel.format(changed)}`;
};

const FeatureSwitchGroup = ({ feature, state, changed_at }: Schemas["FeatureSwitch"]) => {
  const switchFeature = useSwitchFeature(feature);

  const save = (value: string) => {
    const picked = STATES.find((option) => option.state === value);
    if (!picked) return;
    switchFeature.mutate(picked.state, {
      onError: () => toast.error("Não foi possível salvar. Tente de novo."),
    });
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 id={`${feature}-title`} className="text-lg leading-6 font-bold">
        {FEATURE_LABEL[feature]}
      </h2>
      <RadioGroup
        value={switchFeature.isPending ? switchFeature.variables : state}
        onValueChange={save}
        disabled={switchFeature.isPending}
        aria-labelledby={`${feature}-title`}
        aria-describedby={`${feature}-hint`}
        className="gap-2"
      >
        {STATES.map((option) => (
          <label
            key={option.state}
            htmlFor={`${feature}-${option.state}`}
            className="bg-muted has-data-[state=checked]:ring-primary flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-base font-semibold has-disabled:cursor-not-allowed has-disabled:opacity-50 has-data-[state=checked]:ring-2"
          >
            <RadioGroupItem id={`${feature}-${option.state}`} value={option.state} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
      <div id={`${feature}-hint`} className="text-muted-foreground text-sm">
        <p>Vale no próximo acesso de cada pessoa.</p>
        <p>{lastChange(changed_at)}</p>
      </div>
    </section>
  );
};

/** Picking an option saves it. */
export const FeatureSwitchesForm = () => {
  const switches = useFeatureSwitches();
  if (switches.isError)
    return <PageError message="Não foi possível carregar os menus." onRetry={() => switches.refetch()} />;
  if (!switches.data) return <SkeletonRows count={3} />;
  return switches.data.map((each) => <FeatureSwitchGroup key={each.feature} {...each} />);
};
