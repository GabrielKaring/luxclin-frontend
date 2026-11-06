"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { startOnboardingSessionAction } from "../actions";
import { ResendInviteCard } from "./ResendInviteCard";

type EntryPhase = "exchanging" | "link-refused" | "unavailable";

export function OnboardingEntry({ token }: Readonly<{ token: string }>) {
  const router = useRouter();
  const [phase, setPhase] = useState<EntryPhase>("exchanging");
  const spent = useRef(false);

  const exchange = useCallback(async () => {
    if (spent.current) return;
    spent.current = true;
    setPhase("exchanging");

    const result = await startOnboardingSessionAction(token).catch(() => null);

    if (result?.status === "ok") {
      router.replace("/onboarding");
      return;
    }

    spent.current = false;
    setPhase(result?.status ?? "unavailable");
  }, [router, token]);

  useEffect(() => {
    void exchange();
  }, [exchange]);

  if (phase === "link-refused") {
    return <ResendInviteCard />;
  }

  if (phase === "unavailable") {
    return (
      <LuxLoadFailed
        title="Não foi possível abrir seu convite"
        message="O servidor não respondeu como esperado. Tente de novo em alguns instantes; se não abrir, peça um novo link."
        action={<LuxRetryButton onRetry={() => void exchange()} />}
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <Loader2 className="size-6 motion-safe:animate-spin text-primary-600" />
      <p className="text-sm text-neutral-600">Validando seu convite...</p>
    </div>
  );
}
