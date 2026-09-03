"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Clock } from "lucide-react";
import { loginSchema, type LoginSchema } from "../schemas";
import { signInAction, type LoginFailureCode } from "../actions";
import { LockedAccountNotice } from "./LockedAccountNotice";
import { Button, Input, Label, Card, CardContent, CardHeader, CardTitle } from "@/shared/ui";

const DEFAULT_WAIT_SECONDS = 60;

type PlainFailureCode = Exclude<LoginFailureCode, "TOO_MANY_REQUESTS" | "ACCOUNT_LOCKED">;

const FAILURE_MESSAGES: Record<PlainFailureCode, string> = {
  INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
  CONNECTION_ERROR:
    "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.",
  UNKNOWN: "Não foi possível entrar agora. Tente novamente em instantes.",
};

function accountKey(email: string): string {
  return email.trim().toLowerCase();
}

function formatWait(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];

  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minuto" : "minutos"}`);
  if (seconds > 0) parts.push(`${seconds} ${seconds === 1 ? "segundo" : "segundos"}`);

  return parts.join(" e ");
}

export function LoginForm() {
  const [failure, setFailure] = useState<LoginFailureCode | null>(null);
  const [lockedEmail, setLockedEmail] = useState("");
  const [linkRequests, setLinkRequests] = useState<ReadonlySet<string>>(new Set());
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);

  const isWaiting = waitSeconds > 0;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (waitUntil === null) return;

    const deadline = waitUntil;

    function tick() {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

      setWaitSeconds(remaining);

      if (remaining === 0) setWaitUntil(null);
    }

    tick();

    const timer = window.setInterval(tick, 1000);

    return () => window.clearInterval(timer);
  }, [waitUntil]);

  async function onSubmit(data: LoginSchema) {
    let result: Awaited<ReturnType<typeof signInAction>>;

    try {
      result = await signInAction(data);
    } catch {
      result = { success: false, code: "CONNECTION_ERROR" };
    }

    if (!result || result.success) return;

    const code = result.code ?? "UNKNOWN";

    setFailure(code);

    setLockedEmail((current) => {
      if (code === "ACCOUNT_LOCKED") return data.email;
      if (code === "INVALID_CREDENTIALS") return "";

      return accountKey(data.email) === accountKey(current) ? current : "";
    });

    if (code !== "TOO_MANY_REQUESTS") return;

    const seconds = result.retryAfter ?? DEFAULT_WAIT_SECONDS;

    setWaitSeconds(seconds);
    setWaitUntil(Date.now() + seconds * 1000);
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Entrar</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="seu@email.com"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email && (
              <p role="alert" className="text-body-sm text-danger-fg">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="password">Senha</Label>
              <Link
                href="/forgot-password"
                className="text-body-sm text-primary-600 underline-offset-4 hover:underline"
              >
                Esqueci minha senha
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && (
              <p role="alert" className="text-body-sm text-danger-fg">
                {errors.password.message}
              </p>
            )}
          </div>

          {failure === "TOO_MANY_REQUESTS" && (
            <div
              role="alert"
              className="text-body-sm flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"
            >
              <Clock className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-1">
                <p>Muitas tentativas seguidas. Aguarde para tentar de novo.</p>
                {isWaiting && (
                  <p aria-live="off">
                    Você poderá tentar novamente em {formatWait(waitSeconds)}.
                  </p>
                )}
                <p aria-live="polite">{isWaiting ? "" : "Você já pode tentar novamente."}</p>
              </div>
            </div>
          )}

          {lockedEmail !== "" && (
            <LockedAccountNotice
              email={lockedEmail}
              requested={linkRequests.has(accountKey(lockedEmail))}
              onRequested={() =>
                setLinkRequests((current) =>
                  new Set(current).add(accountKey(lockedEmail))
                )
              }
            />
          )}

          {failure && failure !== "TOO_MANY_REQUESTS" && failure !== "ACCOUNT_LOCKED" && (
            <p
              role="alert"
              className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {FAILURE_MESSAGES[failure]}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting || isWaiting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
