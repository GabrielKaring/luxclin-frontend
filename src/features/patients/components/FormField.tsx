import { Label } from "@/shared/ui";

interface FormFieldProps {
  label: string;
  error?: string;
  children: React.ReactNode;
}

/** Campo de formulário com rótulo e mensagem de erro inline. */
export function FormField({ label, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-danger-fg">{error}</p>}
    </div>
  );
}
