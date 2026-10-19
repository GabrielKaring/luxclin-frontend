"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { fontVariables } from "./fonts";
import "./globals.css";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: Readonly<GlobalErrorProps>) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="pt-BR" className={fontVariables}>
      <body className="antialiased">
        <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
          <div className="w-full max-w-md">
            <LuxLoadFailed
              title="Algo deu errado"
              message="Não foi possível exibir esta página. Tente de novo em alguns instantes."
              action={<LuxRetryButton onRetry={reset} />}
            />
          </div>
        </div>
      </body>
    </html>
  );
}
