import { Label } from "@/shared/ui";

interface FormFieldProps {
  label: string;
  /** id do controle associado. */
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}

export function FormField({ label, htmlFor, error, children }: Readonly<FormFieldProps>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="text-body-sm text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
