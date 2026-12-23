"use client";

import { useSyncExternalStore } from "react";

import { toast } from "sonner";

import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useConsents, useUpdateResearchConsent } from "@/entities/consent/consent-query";
import { hasStatus, problemMessage, type Schemas } from "@/shared/api/client";
import { PageError } from "@/shared/ui/page-state";

const WHEN_ON = [
  "Seus valores, categorias e meses podem entrar em estatísticas de grupos.",
  "Essas estatísticas podem ser vendidas ou entregues a empresas e pesquisadores.",
  "Cada grupo tem pelo menos 50 pessoas. São 1.000 se quem recebe já tem clientes próprios.",
  "No máximo, mostramos o estado, o mês e faixas largas de valor. Hoje não perguntamos seu estado.",
  "Seu nome, seu e-mail e os textos que você escreve nunca entram.",
];

const WHEN_OFF = [
  "O Soldi funciona igual, com tudo o que tem hoje.",
  "Seus lançamentos não entram nessas estatísticas.",
];

const SAO_PAULO_DAY = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

const stateLine = ({ granted, decided_at }: Schemas["Consent"]) => {
  if (!granted) return "Desligado. Seus lançamentos não entram em pesquisas.";
  const since = decided_at ? ` desde ${SAO_PAULO_DAY.format(new Date(decided_at))}` : "";
  return `Ligado${since}. Obrigado por contribuir.`;
};

const subscribeConnection = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

const Points = ({ title, points }: { title: string; points: string[] }) => (
  <div className="flex flex-col gap-2">
    <h3 className="font-semibold">{title}</h3>
    <ul className="flex list-disc flex-col gap-1 pl-5">
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  </div>
);

const ResearchSwitch = () => {
  const consents = useConsents();
  const save = useUpdateResearchConsent();
  const online = useSyncExternalStore(
    subscribeConnection,
    () => navigator.onLine,
    () => true,
  );
  const research = consents.data?.research;

  if (consents.isError)
    return (
      <PageError
        message={online ? "Não deu para ver sua escolha." : "Você está sem internet. Conecte e tente de novo."}
        onRetry={() => consents.refetch()}
      />
    );

  const toggle = (granted: boolean) => {
    if (!navigator.onLine) {
      toast.error("Você está sem internet. Sua escolha não mudou.");
      return;
    }
    save.mutate(granted, {
      onError: (error) => {
        if (hasStatus(error, 401)) return;
        toast.error(problemMessage(error) ?? "Não deu para salvar. Confira a opção e tente de novo.");
        consents.refetch();
      },
    });
  };

  return (
    <label
      htmlFor="research-switch"
      className="bg-muted flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-2"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span id="research-switch-label" className="font-medium">
          Usar meus lançamentos em estatísticas
        </span>
        {research ? (
          <span id="research-state" aria-live="polite" className="text-muted-foreground min-h-12 lg:min-h-6">
            {save.isPending ? "Salvando…" : stateLine(research)}
          </span>
        ) : (
          <Skeleton className="h-12 lg:h-6" />
        )}
      </span>
      {research ? (
        <Switch
          id="research-switch"
          aria-labelledby="research-switch-label"
          aria-describedby="research-state"
          className="shrink-0"
          checked={save.isPending ? save.variables : research.granted}
          disabled={save.isPending}
          onCheckedChange={toggle}
        />
      ) : (
        <Skeleton className="h-5 w-8 shrink-0 rounded-full" />
      )}
    </label>
  );
};

export const ResearchConsent = () => (
  <section
    aria-labelledby="research-title"
    className="bg-card border-primary flex flex-col gap-4 rounded-2xl border p-4 text-base shadow-sm lg:p-6"
  >
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 id="research-title" className="text-lg leading-6 font-bold">
        Contribuir com pesquisas
      </h2>
      <span className="bg-secondary text-primary rounded-full px-3 py-1 text-xs font-semibold">Opcional</span>
    </header>
    <p>Ajude a mostrar como as pessoas gastam e guardam dinheiro.</p>
    <ResearchSwitch />
    <Points title="Se você ligar" points={WHEN_ON} />
    <Points title="Se ficar desligado" points={WHEN_OFF} />
    <p>
      Você pode mudar quando quiser. Ao desligar, seus dados não entram em novas estatísticas. As que já foram entregues
      não têm como voltar.
    </p>
  </section>
);
