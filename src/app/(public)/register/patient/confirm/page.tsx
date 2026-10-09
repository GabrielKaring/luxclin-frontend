import { AuthSwitchLink } from "@/features/auth/components/AuthSwitchLink";
import { PatientConfirmForm } from "@/features/auth/components/PatientConfirmForm";
import { SignInLayout } from "@/features/auth/components/SignInLayout";

interface PatientConfirmPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function PatientConfirmPage({
  searchParams,
}: Readonly<PatientConfirmPageProps>) {
  const { token: rawToken } = await searchParams;
  const token = (Array.isArray(rawToken) ? rawToken[0] : rawToken)?.trim();

  return (
    <SignInLayout topSlot={<AuthSwitchLink href="/login">Voltar para o login</AuthSwitchLink>}>
      <PatientConfirmForm token={token || null} />
    </SignInLayout>
  );
}
