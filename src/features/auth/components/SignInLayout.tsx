import { AuthLayout } from "@/shared/ui";

interface SignInLayoutProps {
  topSlot: React.ReactNode;
  children: React.ReactNode;
}

export function SignInLayout({ topSlot, children }: Readonly<SignInLayoutProps>) {
  return (
    <AuthLayout
      quote={
        <>
          A rotina da sua clínica, <em>em um só lugar.</em>
        </>
      }
      subtitle="Agenda, prontuário e financeiro organizados — com o cuidado que seus pacientes esperam."
      topSlot={topSlot}
      copyrightYear={new Date().getFullYear()}
    >
      {children}
    </AuthLayout>
  );
}
