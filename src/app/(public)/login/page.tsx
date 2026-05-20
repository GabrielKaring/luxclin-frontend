import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Luxclin</h1>
          <p className="text-sm text-muted-foreground">
            Gestão de Clínicas Estéticas
          </p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
