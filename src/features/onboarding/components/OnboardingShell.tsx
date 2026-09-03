import { Card, CardContent } from "@/shared/ui";

interface OnboardingShellProps {
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function OnboardingShell({ footer, children }: Readonly<OnboardingShellProps>) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Luxclin</h1>
          <p className="text-sm text-muted-foreground">Cadastro da sua clínica</p>
        </div>
        <Card>
          <CardContent className="pt-6">{children}</CardContent>
        </Card>
        {footer && <div className="flex justify-center">{footer}</div>}
      </div>
    </div>
  );
}
