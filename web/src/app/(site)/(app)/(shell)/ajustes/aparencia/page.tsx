import { ThemeForm } from "@/features/edit-settings/theme-form";
import { SettingsCard } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const AparenciaPage = () => (
  <SettingsSubpage title="Aparência">
    <SettingsCard>
      <ThemeForm />
    </SettingsCard>
  </SettingsSubpage>
);

export default AparenciaPage;
