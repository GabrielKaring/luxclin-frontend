import { Label } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";

interface StepFieldControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
}

interface StepFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (control: StepFieldControlProps) => React.ReactNode;
}

export function StepField({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: Readonly<StepFieldProps>) {
  const hintId = `${htmlFor}-hint`;
  const errorId = `${htmlFor}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children({
        id: htmlFor,
        "aria-invalid": !!error,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={hintId} className="text-body-sm text-neutral-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-body-sm text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
