import { Button, LuxLoadFailed } from "@/shared/ui";
import { safeNext } from "@/shared/lib/routes";
import { signOutAction } from "@/features/auth/actions";

interface SessionUnavailablePageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function SessionUnavailablePage({
  searchParams,
}: Readonly<SessionUnavailablePageProps>) {
  const { next } = await searchParams;
  const destination = safeNext(next ?? null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-md">
        <LuxLoadFailed
          title="Não foi possível retomar seu acesso agora"
          message="O servidor não respondeu ao renovar sua sessão. Ela não foi encerrada — tente de novo em alguns instantes."
          action={
            <div className="flex items-center justify-center gap-2">
              <Button asChild>
                <a href={destination}>Tentar novamente</a>
              </Button>
              <form action={signOutAction}>
                <Button type="submit" variant="outline">
                  Sair
                </Button>
              </form>
            </div>
          }
        />
      </div>
    </div>
  );
}
