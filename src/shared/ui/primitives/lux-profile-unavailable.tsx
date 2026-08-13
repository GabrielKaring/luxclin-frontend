import { LuxLoadFailed } from "./lux-load-failed";

export function LuxProfileUnavailable() {
  return (
    <LuxLoadFailed
      title="Não foi possível carregar seu acesso"
      message="Falhou a leitura do seu perfil, então não sabemos o que liberar. Recarregue a página em alguns instantes."
    />
  );
}
