import { Label } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";

interface StepFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export function StepField({
  label,
  htmlFor,
  error,
  className,
  children,
}: Readonly<StepFieldProps>) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </div>
  );
}
