"use client";

import { PalettePicker } from "@/features/pick-palette/palette-picker";
import { SettingsCard } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const CoresPage = () => (
  <SettingsSubpage title="Cores do app">
    <SettingsCard>
      <PalettePicker />
    </SettingsCard>
  </SettingsSubpage>
);

export default CoresPage;
