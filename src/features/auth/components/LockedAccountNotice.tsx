"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/shared/ui";
import { useForgotPassword } from "../hooks/useForgotPassword";

interface LockedAccountNoticeProps {
  email: string;
  requested: boolean;
  onRequested: () => void;
}

export function LockedAccountNotice({
  email,
  requested,
  onRequested,
}: Readonly<LockedAccountNoticeProps>) {
  const forgotPassword = useForgotPassword();

  return (
    <div
      role="alert"
      className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-2">
        <p>
          A conta foi travada por tentativas de acesso em série. Verifique seu e-mail para
          definir uma nova senha.
        </p>

        {requested ? (
          <p>
            Se houver uma conta para <strong>{email}</strong>, o link de redefinição foi
            enviado. Confira também a caixa de spam.
          </p>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-danger-border bg-transparent text-danger-fg hover:bg-danger-border/40 hover:text-danger-fg"
            onClick={() => forgotPassword.mutate({ email }, { onSuccess: onRequested })}
            disabled={forgotPassword.isPending}
          >
            {forgotPassword.isPending ? "Enviando..." : "Solicitar novo link"}
          </Button>
        )}

        {forgotPassword.error && (
          <p className="border-t border-danger-border pt-2 font-medium">
            {forgotPassword.error.message}
          </p>
        )}
      </div>
    </div>
  );
}
