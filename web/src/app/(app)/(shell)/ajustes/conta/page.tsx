"use client";

import { AccountSection } from "@/widgets/settings/account-section";
import { SettingsCard } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const ContaPage = () => (
  <SettingsSubpage title="Minha conta">
    <SettingsCard>
      <AccountSection />
    </SettingsCard>
  </SettingsSubpage>
);

export default ContaPage;
