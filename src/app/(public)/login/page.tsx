import { LoginForm } from "@/features/auth/components/LoginForm";
import { LuxclinMark, LuxclinWordmark } from "@/shared/ui";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2">
          <h1 className="flex items-center gap-2">
            <LuxclinMark size="lg" />
            <LuxclinWordmark size="lg" />
          </h1>
          <p className="text-body-sm text-neutral-600">Gestão de Clínicas Estéticas</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
