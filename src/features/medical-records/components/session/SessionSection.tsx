import { useId } from "react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME } from "@/shared/ui";

interface SessionSectionProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function SessionSection({ title, action, children }: Readonly<SessionSectionProps>) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={cn(CARD_FRAME, "min-w-0 p-5")}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={headingId} className="text-h3">
          {title}
        </h2>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
