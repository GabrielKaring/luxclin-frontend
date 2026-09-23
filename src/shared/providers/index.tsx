"use client";

import { TanstackProvider } from "./tanstack-provider";
import { ThemeProvider } from "./theme-provider";
import { Toaster } from "sonner";

export function Providers({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TanstackProvider>
        {children}
        <Toaster richColors position="top-right" />
      </TanstackProvider>
    </ThemeProvider>
  );
}
