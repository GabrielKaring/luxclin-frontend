import { useId } from "react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME } from "@/shared/ui";

interface SessionSectionProps {
  title: string;
  children: React.ReactNode;
}

export function SessionSection({ title, children }: Readonly<SessionSectionProps>) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={cn(CARD_FRAME, "min-w-0 p-5")}>
      <h2 id={headingId} className="text-h3">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
