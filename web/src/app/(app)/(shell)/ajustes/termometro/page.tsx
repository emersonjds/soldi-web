"use client";

import { CalendarClock, Thermometer } from "lucide-react";

import { DailyEstimateForm } from "@/features/edit-settings/daily-estimate-form";
import { ThermometerForm } from "@/features/edit-settings/thermometer-form";
import { LiveBadge, SettingsSection, WithSettings } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const TermometroPage = () => (
  <SettingsSubpage title="Termômetro">
    <SettingsSection
      id="termometro"
      icon={Thermometer}
      title="Calibragem do Termômetro Financeiro"
      subtitle="Defina os pontos de corte de saldo disponível projetado que determinam em qual cor o seu mês fechará."
      badge={<LiveBadge />}
    >
      <WithSettings>{(settings) => <ThermometerForm settings={settings} />}</WithSettings>
    </SettingsSection>
    <SettingsSection
      id="diario-previsto"
      icon={CalendarClock}
      title="Diário previsto"
      subtitle="Uma estimativa do que você gasta por dia, para a projeção não ficar mais verde do que vai ser. Não vira lançamento e não entra nos relatórios."
    >
      <WithSettings>{(settings) => <DailyEstimateForm settings={settings} />}</WithSettings>
    </SettingsSection>
  </SettingsSubpage>
);

export default TermometroPage;
