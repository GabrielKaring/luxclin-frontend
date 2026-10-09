import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui";

interface InputWithIconProps extends ComponentProps<typeof Input> {
  icon: LucideIcon;
}

export function InputWithIcon({ icon: Icon, className, ...props }: Readonly<InputWithIconProps>) {
  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400"
      />
      <Input {...props} className={cn("h-11 pl-10", className)} />
    </div>
  );
}
