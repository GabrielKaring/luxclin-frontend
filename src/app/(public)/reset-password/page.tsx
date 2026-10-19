import { Suspense } from "react";
import { AuthSwitchLink } from "@/features/auth/components/AuthSwitchLink";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import { SignInLayout } from "@/features/auth/components/SignInLayout";

export default function ResetPasswordPage() {
  return (
    <SignInLayout topSlot={<AuthSwitchLink href="/login">Voltar para o login</AuthSwitchLink>}>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </SignInLayout>
  );
}
