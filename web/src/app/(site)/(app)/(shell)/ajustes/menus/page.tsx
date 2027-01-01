"use client";

import NotFound from "@/app/not-found";
import { useAdmin } from "@/entities/user/session";
import { FeatureSwitchesForm } from "@/features/edit-settings/feature-switches-form";
import { SettingsCard } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const MenusPage = () => {
  if (!useAdmin()) return <NotFound />;
  return (
    <SettingsSubpage title="Menus em teste">
      <SettingsCard>
        <FeatureSwitchesForm />
      </SettingsCard>
    </SettingsSubpage>
  );
};

export default MenusPage;
