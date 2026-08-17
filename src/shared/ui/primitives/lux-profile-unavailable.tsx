"use client";

import { Button } from "./button";
import { LuxLoadFailed } from "./lux-load-failed";

export function LuxProfileUnavailable() {
  return (
    <LuxLoadFailed
      title="Não foi possível carregar seu acesso"
      message="Falhou a leitura do seu perfil, então não sabemos o que liberar."
      action={
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      }
    />
  );
}
