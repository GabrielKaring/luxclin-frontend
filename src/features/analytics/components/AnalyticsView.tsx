"use client";

import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import type { AgeBand } from "@/shared/types/analytics";
import { CARD_FRAME, LuxPageHeader } from "@/shared/ui";
import type { RecommendationMode } from "../lib/recommendation";
import { AgeBandRecommendationPanel } from "./AgeBandRecommendationPanel";
import { ClientRecommendationPanel, type SelectedClient } from "./ClientRecommendationPanel";
import { ClinicalNotice } from "./RecommendationNotices";
import { RecommendationModeControl } from "./RecommendationModeControl";

interface AnalyticsViewProps {
  initialClientId?: string;
}

export function AnalyticsView({ initialClientId }: Readonly<AnalyticsViewProps>) {
  const [mode, setMode] = useState<RecommendationMode>("client");
  const [client, setClient] = useState<SelectedClient | null>(
    initialClientId ? { id: initialClientId, name: null } : null,
  );
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);

  function changeMode(next: RecommendationMode) {
    if (next !== "client") setClient(null);
    setMode(next);
  }

  return (
    <div>
      <LuxPageHeader title="Recomendações" />

      <section
        aria-label="Recomendação de procedimentos"
        className={cn(CARD_FRAME, "space-y-5 p-5")}
      >
        <RecommendationModeControl value={mode} onValueChange={changeMode} />

        {mode === "client" ? (
          <ClientRecommendationPanel selected={client} onSelect={setClient} />
        ) : (
          <AgeBandRecommendationPanel value={ageBand} onValueChange={setAgeBand} />
        )}

        <ClinicalNotice />
      </section>
    </div>
  );
}
