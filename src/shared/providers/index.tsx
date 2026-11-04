"use client";

import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import { TanstackProvider } from "./tanstack-provider";
import { ThemeProvider } from "./theme-provider";
import { Toaster } from "sonner";

const TOAST_ICONS = {
  success: <CircleCheck className="size-icon-sm text-success-fg" />,
  error: <CircleX className="size-icon-sm text-danger" />,
  warning: <TriangleAlert className="size-icon-sm text-warning-fg" />,
  info: <Info className="size-icon-sm text-info-fg" />,
};

export function Providers({
  children,
  nonce,
}: Readonly<{ children: React.ReactNode; nonce?: string }>) {
  return (
    <ThemeProvider attribute="class" forcedTheme="light" disableTransitionOnChange nonce={nonce}>
      <TanstackProvider>
        {children}
        <Toaster
          className="lux-toaster"
          position="top-right"
          offset={{
            right: "max(24px, env(safe-area-inset-right))",
            left: "max(24px, env(safe-area-inset-left))",
          }}
          icons={TOAST_ICONS}
        />
      </TanstackProvider>
    </ThemeProvider>
  );
}
