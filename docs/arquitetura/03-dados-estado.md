# 3. Dados e estado

## A separação fundamental

O projeto divide "estado" em duas categorias com donos diferentes:

| Categoria | Exemplos | Dono |
|-----------|----------|------|
| **Dados do servidor** | pacientes, agendamentos, comissões | **TanStack Query** |
| **Estado de UI** | sidebar aberta, tema, drawer visível | `useState` local; estado compartilhado pede um store em `src/shared/stores/`, pasta que hoje não existe (ver abaixo) |

A regra é absoluta: **dado de servidor nunca entra em store de UI**. Dados do servidor têm
ciclo de vida próprio (cache, revalidação, invalidação, estados de loading/erro) que o TanStack
Query resolve de fábrica; replicar isso num store manual produz uma segunda fonte da verdade que
sempre acaba dessincronizada.

## TanStack Query — o padrão do projeto

Todo acesso a dados vive em `features/<feature>/hooks/`, um hook por operação:

```ts
// src/features/patients/hooks/usePatients.ts
"use client";
export function usePatients() {
  return useQuery<Patient[]>({
    queryKey: ["patients"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/patients");
      if (!response.ok) throw new Error("Erro ao carregar pacientes.");
      return response.json();
    },
  });
}
```

As decisões embutidas nesse padrão:

- **Query keys seguem `["resource", ...filtros]`** — a key é a identidade do cache. Filtros fazem
  parte da key (`["patients", { search }]`): mudar o filtro é mudar de entrada de cache, não
  refazer a mesma.
- **Mutations invalidam por key**: no `onSuccess` de um `useMutation`,
  `queryClient.invalidateQueries({ queryKey: ["patients"] })` marca o cache como velho e o
  TanStack refaz a busca. O componente não "atualiza a lista na mão" — ele confia na invalidação.
- **Nenhum fetch em componente.** Componente chama hook; hook chama `api()` (documento 2). Isso
  mantém a feature testável e o acesso a dados auditável em um único lugar.
- O `QueryClientProvider` vive em `src/shared/providers/` e envolve a aplicação no layout raiz.

## Promoção de hook para `shared/hooks/`

Quando uma **segunda** feature precisa do mesmo endpoint, o hook sai da slice e vai para
`src/shared/hooks/` — importar entre slices é proibido (documento 1). A promoção acontece **no
segundo consumidor, nunca em antecipação**: na slice o hook tem dono; em `shared/` ele vira
contrato público do projeto inteiro.

`shared/hooks/` hoje guarda `useFinancialSummary`, `useRevenueDaily` e `useAgenda`, usados pelas
telas financeira e de agenda e pelo dashboard da clínica.

Hook promovido aceita um `staleTime` opcional, espalhado **só quando definido**: um
`staleTime: undefined` literal sobrescreveria o padrão do provider em vez de cair nele.

O que o hook precisava junto (classes de erro e normalizadores) vai para `src/shared/lib/<domínio>/`,
já que `shared` não pode importar de `features`. É a origem de `shared/lib/financial/` e
`shared/lib/appointments/`.

## Erro de API se identifica pelo `code`

O mapeamento de erro é sempre pelo `code` da resposta, nunca pela mensagem do backend — mensagem é
texto de apresentação e muda sem aviso.

A exceção: quando o backend reusa um mesmo `code` para razões distintas, quem desambigua é o
`details`. Para esses casos existe o `parseApiError` de `shared/api`; `useCloseCommissionsPeriod` é
o precedente.

O corpo de erro se lê por `errorBody` (`src/shared/api/parseApiError.ts`), ou pelos que já o
chamam, `httpLoadError` (`src/shared/lib/http-error.ts`) e `fieldSaveError`
(`src/shared/api/fieldSaveError.ts`), nunca por `response.json()` direto. O `errorBody` esconde o
texto de 5xx: em todo status a partir de 500, `displayableErrorBody` descarta `message` e `details`
e mantém o `code`, para que nenhum texto cru do servidor chegue à tela. No 502 `API_UNAVAILABLE` do
proxy, a mensagem passa a ser a constante `API_UNAVAILABLE_MESSAGE` do front
(`src/shared/lib/api-unavailable.ts`).

## Store de UI — só o que o servidor não conhece

Store é para estado que pertence exclusivamente à interface (nenhum backend sabe se a sidebar
está recolhida) **e** que mais de uma parte distante da árvore precisa ler. Enquanto o estado é de
uma tela só, ele mora em `useState` — é o caso do intervalo da agenda em `AgendaView`. Por isso
**hoje o projeto não tem nenhum store**: `src/shared/stores/` foi removida quando o último ficou
sem consumidor, e o `zustand` saiu das dependências junto. Ao criar o primeiro, reinstale o pacote
e use arquivo `kebab-case` com sufixo `-store`, acessado por hook.
Se você está prestes a colocar uma lista vinda da API num store, pare: isso é uma query.

## Server Components como padrão

No App Router, componentes são Server Components por padrão; `"use client"` só entra quando o
componente realmente precisa de interatividade/hooks (os hooks de query são client — note o
`"use client"` no topo). Manter os client components pequenos e nas folhas da árvore reduz o
JavaScript enviado ao navegador. No Next 15, `params`/`searchParams`/`cookies()`/`headers()` são
**assíncronos** — sempre `await`.
