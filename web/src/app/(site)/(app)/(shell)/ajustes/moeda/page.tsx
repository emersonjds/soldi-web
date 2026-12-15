"use client";

import { CurrencyForm } from "@/features/edit-settings/currency-form";
import { SettingsCard, WithSettings } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const MoedaPage = () => (
  <SettingsSubpage title="Moeda">
    <SettingsCard>
      <WithSettings>{(settings) => <CurrencyForm settings={settings} />}</WithSettings>
    </SettingsCard>
  </SettingsSubpage>
);

export default MoedaPage;
