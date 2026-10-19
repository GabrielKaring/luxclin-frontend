import { AuthSwitchLink } from "@/features/auth/components/AuthSwitchLink";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { SignInLayout } from "@/features/auth/components/SignInLayout";

export default function LoginPage() {
  return (
    <SignInLayout
      topSlot={
        <AuthSwitchLink prompt="Ainda não tem conta?" href="/register">
          Cadastre sua clínica
        </AuthSwitchLink>
      }
    >
      <LoginForm />
      <p className="text-body-sm mt-6 text-center text-neutral-600">
        <AuthSwitchLink href="/register/patient">Sou paciente — criar conta</AuthSwitchLink>
      </p>
    </SignInLayout>
  );
}
