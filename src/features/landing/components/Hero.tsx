import { Button } from "@/shared/ui";
import Link from "next/link";

export function Hero() {
  return (
    <section className="flex flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
        Gestão inteligente para clínicas estéticas
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
        Luxclin centraliza agendamentos, prontuários e finanças em um só lugar,
        eliminando conflitos de recursos e proporcionando total transparência
        financeira.
      </p>
      <div className="mt-10 flex gap-4">
        <Button asChild size="lg">
          <Link href="/register">Começar gratuitamente</Link>
        </Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/login">Já tenho conta</Link>
        </Button>
      </div>
    </section>
  );
}
