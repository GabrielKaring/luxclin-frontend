"use client";

import { useQuery } from "@tanstack/react-query";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { previousSession } from "../lib/previousSession";
import { fetchTimeline, timelineRetry } from "./useMedicalRecords";

async function findPreviousSession(
  patientId: string,
  appointmentId: string,
  scheduledAt: string,
): Promise<TimelineEntry | null> {
  let page: number | null = 1;
  const seen: TimelineEntry[] = [];

  while (page !== null) {
    const result = await fetchTimeline(
      patientId,
      new URLSearchParams({ per_page: "5", page: String(page) }),
    );
    seen.push(...result.entries);

    const found = previousSession(seen, appointmentId, scheduledAt);
    if (found) return found;

    page = result.nextPage;
  }

  return null;
}

export function useLastSession(patientId: string, appointmentId: string, scheduledAt: string) {
  return useQuery<TimelineEntry | null>({
    queryKey: ["timeline", patientId, "last-session", appointmentId, scheduledAt],
    enabled: Boolean(patientId && appointmentId && scheduledAt),
    retry: timelineRetry,
    queryFn: () => findPreviousSession(patientId, appointmentId, scheduledAt),
  });
}
