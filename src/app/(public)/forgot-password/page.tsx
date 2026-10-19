import { AuthSwitchLink } from "@/features/auth/components/AuthSwitchLink";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";
import { SignInLayout } from "@/features/auth/components/SignInLayout";

export default function ForgotPasswordPage() {
  return (
    <SignInLayout topSlot={<AuthSwitchLink href="/login">Voltar para o login</AuthSwitchLink>}>
      <ForgotPasswordForm />
    </SignInLayout>
  );
}
