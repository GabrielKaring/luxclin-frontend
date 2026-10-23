"use client";

import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SETTINGS_SECTIONS, SettingsNav, type SettingsSection } from "./SettingsNav";

interface SettingsSectionsProps {
  sections: Readonly<Partial<Record<SettingsSection, ReactNode>>>;
}

export function SettingsSections({ sections }: Readonly<SettingsSectionsProps>) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const available = SETTINGS_SECTIONS.map((section) => section.id).filter(
    (id) => sections[id] !== undefined,
  );
  const requested = available.find((id) => id === searchParams.get("section"));
  const active = requested ?? available[0];

  if (!active) return null;

  function handleSelect(section: SettingsSection) {
    const target = section === available[0] ? "/settings" : `/settings?section=${section}`;
    router.replace(target, { scroll: false });
  }

  if (available.length === 1) {
    return <div className="space-y-6">{sections[active]}</div>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <SettingsNav active={active} available={available} onSelect={handleSelect} />
      <div className="min-w-0 space-y-6">{sections[active]}</div>
    </div>
  );
}
