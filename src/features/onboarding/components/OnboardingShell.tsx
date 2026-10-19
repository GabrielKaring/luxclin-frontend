import { Card, CardContent, LuxclinMark, LuxclinWordmark } from "@/shared/ui";

interface OnboardingShellProps {
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function OnboardingShell({ footer, children }: Readonly<OnboardingShellProps>) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2">
          <h1 className="flex items-center gap-2">
            <LuxclinMark size="lg" />
            <LuxclinWordmark size="lg" />
          </h1>
          <p className="text-body-sm text-neutral-600">Cadastro da sua clínica</p>
        </div>
        <Card>
          <CardContent className="pt-6">{children}</CardContent>
        </Card>
        {footer && <div className="flex justify-center">{footer}</div>}
      </div>
    </div>
  );
}
