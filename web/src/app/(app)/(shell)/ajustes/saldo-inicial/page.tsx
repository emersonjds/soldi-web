"use client";

import { OpeningForm } from "@/features/edit-settings/opening-form";
import { SettingsCard, WithSettings } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const SaldoInicialPage = () => (
  <SettingsSubpage title="Saldo inicial">
    <SettingsCard>
      <WithSettings>{(settings) => <OpeningForm settings={settings} />}</WithSettings>
    </SettingsCard>
  </SettingsSubpage>
);

export default SaldoInicialPage;
