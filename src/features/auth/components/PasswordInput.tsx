"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { cn } from "@/shared/lib/utils";
import { InputWithIcon } from "./InputWithIcon";

type PasswordInputProps = Omit<ComponentProps<typeof InputWithIcon>, "type" | "icon">;

export function PasswordInput({ className, ...props }: Readonly<PasswordInputProps>) {
  const [visible, setVisible] = useState(false);
  const hydrated = useHydrated();

  return (
    <div className="relative">
      <InputWithIcon
        {...props}
        icon={Lock}
        type={visible ? "text" : "password"}
        className={cn("pr-11", className)}
      />
      <button
        type="button"
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-controls={props.id}
        disabled={!hydrated}
        onClick={() => setVisible((current) => !current)}
        className="absolute right-1.5 top-1/2 flex -translate-y-1/2 rounded-sm p-2 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
      >
        {visible ? (
          <EyeOff aria-hidden className="size-4" />
        ) : (
          <Eye aria-hidden className="size-4" />
        )}
      </button>
    </div>
  );
}
