import { Label } from "@/shared/ui";

interface FormFieldProps {
  label: string;
  /** id do controle associado — usado no htmlFor do Label e no aria da mensagem de erro. */
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}

/** Campo de formulário com rótulo associado e mensagem de erro inline. */
export function FormField({ label, htmlFor, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="text-xs text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
