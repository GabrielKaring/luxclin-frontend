"use client";

import { useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, CalendarClock, CalendarX, LinkIcon, type LucideIcon } from "lucide-react";
import { useRetryAfterCountdown } from "@/shared/hooks/useRetryAfterCountdown";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  FormAlert,
  LuxLinesSkeleton,
  TooManyAttemptsNotice,
} from "@/shared/ui";
import {
  useAppointmentConfirmation,
  useConfirmAppointmentPresence,
} from "../hooks/useAppointmentConfirmation";
import {
  deadLinkFrom,
  INVALID_LINK,
  throttleSecondsOf,
  UNAVAILABLE_MESSAGE,
  type DeadLink,
} from "../lib/confirmation";
import { AppointmentSummary } from "./AppointmentSummary";

interface ConfirmationCardProps {
  title: string;
  icon?: ReactNode;
  description?: string;
  live?: boolean;
  children?: ReactNode;
}

function ConfirmationCard({ title, icon, description, live, children }: Readonly<ConfirmationCardProps>) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader role={live ? "status" : undefined}>
        <h1 className="text-display flex items-center gap-2">
          {icon}
          {title}
        </h1>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {children && <CardContent className="space-y-4">{children}</CardContent>}
    </Card>
  );
}

const DEAD_LINK_ICONS: Record<DeadLink["kind"], LucideIcon> = {
  link: LinkIcon,
  cancelled: CalendarX,
  review: CalendarClock,
};

function DeadLinkCard({ deadLink }: Readonly<{ deadLink: DeadLink }>) {
  const Icon = DEAD_LINK_ICONS[deadLink.kind];

  return (
    <ConfirmationCard
      title={deadLink.title}
      icon={<Icon aria-hidden className="size-5 shrink-0 text-danger-fg" />}
    >
      <p role="alert" className="text-body-sm text-neutral-800">
        {deadLink.message}
      </p>
    </ConfirmationCard>
  );
}

const confirmedIcon = <CalendarCheck aria-hidden className="size-5 shrink-0 text-success-fg" />;

export function AppointmentConfirmationView() {
  const token = useSearchParams().get("token") ?? "";
  const confirmation = useAppointmentConfirmation(token);
  const confirm = useConfirmAppointmentPresence();
  const { waitSeconds, isWaiting, start: startWait } = useRetryAfterCountdown();
  const sending = useRef(false);

  const [countedError, setCountedError] = useState<Error | null>(null);

  const error = confirm.error ?? confirmation.error;
  const throttleSeconds = throttleSecondsOf(error);

  if (throttleSeconds !== undefined && error !== countedError) {
    setCountedError(error);
    startWait(throttleSeconds);
  }

  function handleConfirm() {
    if (sending.current) return;

    sending.current = true;
    confirm.mutate(token, {
      onError: () => {
        sending.current = false;
      },
    });
  }

  function handleRetry() {
    confirm.reset();
    void confirmation.refetch();
  }

  if (!token) return <DeadLinkCard deadLink={INVALID_LINK} />;

  if (confirm.data) {
    return (
      <ConfirmationCard
        live
        icon={confirmedIcon}
        title={
          confirm.data.alreadyConfirmed ? "Sua presença já estava confirmada" : "Presença confirmada"
        }
        description="A clínica já sabe que você vai comparecer."
      >
        <AppointmentSummary confirmation={confirm.data} />
      </ConfirmationCard>
    );
  }

  const deadLink = deadLinkFrom(error);

  if (deadLink) return <DeadLinkCard deadLink={deadLink} />;

  if (error) {
    return (
      <ConfirmationCard title="Confirmar presença">
        {throttleSeconds === undefined ? (
          <FormAlert>{UNAVAILABLE_MESSAGE}</FormAlert>
        ) : (
          <TooManyAttemptsNotice waitSeconds={waitSeconds} />
        )}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={isWaiting || confirmation.isFetching}
          onClick={handleRetry}
        >
          {confirmation.isFetching ? "Carregando…" : "Tentar de novo"}
        </Button>
      </ConfirmationCard>
    );
  }

  if (!confirmation.data) {
    return (
      <ConfirmationCard title="Confirmar presença">
        <LuxLinesSkeleton label="Carregando o atendimento" />
      </ConfirmationCard>
    );
  }

  if (confirmation.data.status === "confirmed") {
    return (
      <ConfirmationCard icon={confirmedIcon} title="Sua presença já está confirmada">
        <AppointmentSummary confirmation={confirmation.data} />
      </ConfirmationCard>
    );
  }

  return (
    <ConfirmationCard
      title="Confirmar presença"
      description="Confira o atendimento e avise a clínica de que você vai comparecer."
    >
      <AppointmentSummary confirmation={confirmation.data} />
      <Button type="button" className="w-full" disabled={confirm.isPending} onClick={handleConfirm}>
        {confirm.isPending ? "Confirmando…" : "Confirmar presença"}
      </Button>
    </ConfirmationCard>
  );
}
