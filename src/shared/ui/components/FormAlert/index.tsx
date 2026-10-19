import { AlertTriangle } from "lucide-react";

export function FormAlert({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <p
      role="alert"
      className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
