/app/api/proxy/[...path]/route.ts
Comment on lines 11 to 13
  const { path } = await params;
  const targetUrl = `${API_URL}/${path.join("/")}`;

Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
High
O proxy está ignorando a querystring. targetUrl é montada apenas com path.join("/"), então chamadas como /api/proxy/api/v1/rooms?per_page=100 ou com search/page perdem os parâmetros e chegam na API sem filtros/paginação. Anexe req.nextUrl.search (ou req.nextUrl.searchParams) à targetUrl ao fazer o fetch.

Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/api/auth/refresh-token/route.ts
  await session.save();

  return NextResponse.json({ ok: true });
  const res = NextResponse.json({ ok: true });
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
A rota de refresh agora retorna { ok: true }, mas o cliente HTTP (src/shared/api/client.ts) faz response.json() e espera data.access_token para concluir o refresh. Isso pode gerar undefined silencioso e divergir da documentação/uso atual. Ajuste esta rota para também retornar access_token/refresh_token no JSON (ou atualize o cliente para não esperar esses campos).

Suggested changeset 1 (1)
src/app/api/auth/refresh-token/route.ts
Original file line number	Diff line number	Diff line change
     return NextResponse.json({ error: "Resposta de autenticação inválida." }, { status: 502 });
   }
   const res = NextResponse.json({ ok: true });
   const res = NextResponse.json({
     ok: true,
     data: {
       access_token,
       refresh_token,
     },
   });
   res.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, access_token, cookieOptions);
   res.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, refresh_token, cookieOptions);
   return res;
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/(private)/layout.tsx
Comment on lines +1 to +14
import { redirect } from "next/navigation";
import { getSession } from "@/shared/lib/get-session";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accessToken } = await getSession();

  if (!accessToken) {
    redirect("/login");
  }

Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
High
O PrivateLayout redireciona para /login quando não há accessToken no cookie. Isso entra em conflito com a estratégia do middleware/proxy (que tenta obter um novo access_token via refresh_token quando o access não existe). Como cookies setados no middleware são enviados na resposta e não ficam disponíveis no mesmo request do Server Component, a renderização pode redirecionar antes de aproveitar o refresh. Considere remover esse redirect do layout (deixando o controle no middleware) ou, quando o middleware fizer refresh, redirecionar para a mesma URL para disparar uma nova request já com o cookie atualizado.

Suggested changeset 1 (1)
src/app/(private)/layout.tsx
Original file line number	Diff line number	Diff line change
 import { redirect } from "next/navigation";
 import { getSession } from "@/shared/lib/get-session";
 export default async function PrivateLayout({
   children,
 }: {
   children: React.ReactNode;
 }) {
   const { accessToken } = await getSession();
   if (!accessToken) {
     redirect("/login");
   }
   return (
     <div className="flex min-h-screen">
       {/* Sidebar e Header serão montados aqui via @/shared/ui/layout */}
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/rooms/components/ConfirmDeactivateRoomDialog.tsx
Comment on lines +17 to +18
    await deactivate.mutateAsync(room.id);
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
handleConfirm usa mutateAsync sem try/catch. Se a mutation rejeitar, a exceção pode propagar como unhandled rejection no handler de evento e poluir console/telemetria (mesmo com onError exibindo toast). Siga o padrão já usado em features/users envolvendo mutateAsync em try/catch e só feche o dialog quando a mutation concluir com sucesso.

Suggested changeset 1 (1)
src/features/rooms/components/ConfirmDeactivateRoomDialog.tsx
Original file line number	Diff line number	Diff line change
   const deactivate = useDeactivateRoom();
   async function handleConfirm() {
     await deactivate.mutateAsync(room.id);
     onClose();
     try {
       await deactivate.mutateAsync(room.id);
       onClose();
     } catch {
       // Erro já tratado pela mutation (ex.: onError/toast); evita unhandled rejection.
     }
   }
   return (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/rooms/components/RoomFormDrawer.tsx
Comment on lines +35 to +40
    if (isEditing) {
      await updateRoom.mutateAsync({ id: room.id, data });
    } else {
      await createRoom.mutateAsync(data as CreateRoomSchema);
    }
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
onSubmit faz await mutateAsync(...) sem try/catch. Em caso de erro a exceção propaga e pode gerar unhandled rejection (além de fechar o drawer não acontecer, mas ainda assim logar erro). Recomendo capturar o erro no submit (seguindo o padrão de features/users/components/UserModal.tsx) e só chamar onClose() no sucesso.

Suggested changeset 1 (1)
src/features/rooms/components/RoomFormDrawer.tsx
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/procedures/components/ProcedureFormDrawer.tsx
Comment on lines +31 to +32
    await createProcedure.mutateAsync(data);
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
onSubmit usa mutateAsync sem try/catch. Se a mutation falhar, a exceção pode propagar no submit handler e aparecer como unhandled rejection. Capture o erro no submit (e só feche o drawer no sucesso) para manter o comportamento consistente com outros formulários do projeto.

Suggested changeset 1 (1)
src/features/procedures/components/ProcedureFormDrawer.tsx
Original file line number	Diff line number	Diff line change
   });
   async function onSubmit(data: CreateProcedureSchema) {
     await createProcedure.mutateAsync(data);
     onClose();
     try {
       await createProcedure.mutateAsync(data);
       onClose();
     } catch {
       // Mantém o drawer aberto quando a criação falha.
     }
   }
   return (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/procedures/components/ProceduresPage.tsx
Comment on lines +144 to +145
    await deactivate.mutateAsync(procedure.id);
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
handleConfirm chama mutateAsync sem try/catch. Se a requisição falhar, a exceção pode propagar como unhandled rejection no event handler. Envolva em try/catch e só feche o dialog (onClose) após sucesso.

Suggested changeset 1 (1)
src/features/procedures/components/ProceduresPage.tsx
Original file line number	Diff line number	Diff line change
   const deactivate = useDeactivateProcedure();
   async function handleConfirm() {
     await deactivate.mutateAsync(procedure.id);
     onClose();
     try {
       await deactivate.mutateAsync(procedure.id);
       onClose();
     } catch {
       // Keep the dialog open when the request fails and prevent an unhandled rejection.
     }
   }
   return (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/equipment/components/EquipmentFormDrawer.tsx
Comment on lines +38 to +43
    if (isEditing) {
      await updateEquipment.mutateAsync({ id: equipment.id, data });
    } else {
      await createEquipment.mutateAsync(data as CreateEquipmentSchema);
    }
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
onSubmit faz await mutateAsync(...) sem try/catch. Em caso de falha, a exceção pode propagar e gerar unhandled rejection. Sugestão: tratar erro no submit e chamar onClose() apenas quando a mutation concluir com sucesso, mantendo o padrão adotado em outros componentes.

Suggested changeset 1 (1)
src/features/equipment/components/EquipmentFormDrawer.tsx
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/equipment/components/ConfirmDeactivateEquipmentDialog.tsx
Comment on lines +17 to +18
    await deactivate.mutateAsync(equipment.id);
    onClose();
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
handleConfirm usa mutateAsync sem try/catch. Se a mutation falhar, a exceção pode propagar no handler de clique como unhandled rejection. Envolva em try/catch e apenas feche o dialog no sucesso.

Suggested changeset 1 (1)
src/features/equipment/components/ConfirmDeactivateEquipmentDialog.tsx
Original file line number	Diff line number	Diff line change
   const deactivate = useDeactivateEquipment();
   async function handleConfirm() {
     await deactivate.mutateAsync(equipment.id);
     onClose();
     try {
       await deactivate.mutateAsync(equipment.id);
       onClose();
     } catch {
       // Mantém o diálogo aberto quando a mutation falha e evita unhandled rejection.
     }
   }
   return (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
CLAUDE.md
- `features/<slice>` may import from `shared` only — never from other feature slices
- `shared` must not import from `features` or `app`
- Do not create cross-feature imports; extract shared logic to `shared/` instead
- Feature components should only have a maximum of 220 writes.
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
A regra adicionada "Feature components should only have a maximum of 220 writes." está ambígua ("writes" não fica claro no contexto) e pode confundir contribuições futuras. Sugestão: esclarecer o que é "writes" (ex.: linhas, props, estados, complexidade) ou ajustar o texto para o termo correto.

Suggested changeset 1 (1)
CLAUDE.md
Original file line number	Diff line number	Diff line change
 - `features/<slice>` may import from `shared` only — never from other feature slices
 - `shared` must not import from `features` or `app`
 - Do not create cross-feature imports; extract shared logic to `shared/` instead
 - Feature components should only have a maximum of 220 writes.
 - Feature components should have a maximum of 220 lines of code.
 ## Naming Conventions (mandatory)
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/shared/lib/proxy.ts
Comment on lines +43 to +50
async function tryRefreshToken(
  refreshToken: string
): Promise<{ access_token: string; refresh_token: string } | null> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/refresh`,
      {
        method: "POST",
Copilot commented 1 hour ago
Copilot
Copilot
AI
1 hour ago
Medium
tryRefreshToken monta a URL usando diretamente process.env.NEXT_PUBLIC_API_URL sem fallback. Em outras partes do PR (actions, rotas /api/*) existe fallback para http://localhost:8000, então aqui undefined/api/v1/auth/refresh pode quebrar ambiente local/preview se a env não estiver setada. Padronize usando a mesma constante/fallback.