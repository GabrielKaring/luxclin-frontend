import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";
import { Label } from "@/shared/ui";
import { REGISTER_FIELD_MAX_LENGTH } from "../schemas";
import { InputWithIcon } from "./InputWithIcon";

const COUNTER_VISIBLE_FROM = REGISTER_FIELD_MAX_LENGTH - 40;

interface RegisterTextFieldProps extends Omit<ComponentProps<typeof InputWithIcon>, "id"> {
  id: string;
  label: string;
  length: number;
  hint?: string;
  error?: string;
}

export function RegisterTextField({
  id,
  label,
  length,
  hint,
  error,
  ...inputProps
}: Readonly<RegisterTextFieldProps>) {
  const showCounter = length >= COUNTER_VISIBLE_FROM;
  const counterId = `${id}-count`;
  const messageId = error ? `${id}-error` : `${id}-hint`;
  const describedBy = [showCounter && counterId, (error || hint) && messageId]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {showCounter && (
          <span
            id={counterId}
            className={cn(
              "text-body-sm tabular-nums",
              length > REGISTER_FIELD_MAX_LENGTH ? "font-semibold text-danger-fg" : "text-neutral-600"
            )}
          >
            {length}/{REGISTER_FIELD_MAX_LENGTH}
          </span>
        )}
      </div>
      <InputWithIcon
        id={id}
        aria-invalid={!!error}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />
      {error && (
        <p id={messageId} role="alert" className="text-body-sm text-danger-fg">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={messageId} className="text-body-sm text-neutral-600">
          {hint}
        </p>
      )}
    </div>
  );
}
