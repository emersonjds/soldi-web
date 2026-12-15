"use client";

import { useSearchParams } from "next/navigation";

import { DeleteEntriesForm } from "@/features/delete-entries/delete-entries-form";
import { monthParam } from "@/shared/lib/date";
import { SettingsCard, WithSettings } from "@/widgets/settings/settings-section";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const ApagarPage = () => {
  const month = monthParam(useSearchParams().get("m"));

  return (
    <SettingsSubpage title="Apagar lançamentos">
      <SettingsCard>
        <WithSettings>
          {(settings) => <DeleteEntriesForm key={month} month={month} opening={settings.opening_date} />}
        </WithSettings>
      </SettingsCard>
    </SettingsSubpage>
  );
};

export default ApagarPage;
