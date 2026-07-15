# 3. Dados e estado

## A separação fundamental

O projeto divide "estado" em duas categorias com donos diferentes:

| Categoria | Exemplos | Dono |
|-----------|----------|------|
| **Dados do servidor** | pacientes, agendamentos, comissões | **TanStack Query** |
| **Estado de UI** | sidebar aberta, tema, drawer visível | **Zustand** (`src/shared/stores/`) |

A regra é absoluta: **dado de servidor nunca entra em store Zustand**. Dados do servidor têm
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

## Zustand — só o que o servidor não conhece

`src/shared/stores/ui-store.ts` guarda estado que pertence exclusivamente à interface (nenhum
backend sabe se a sidebar está recolhida). Store com sufixo `-store`, acessado por hook. Se você
está prestes a colocar uma lista vinda da API num store, pare: isso é uma query.

## Server Components como padrão

No App Router, componentes são Server Components por padrão; `"use client"` só entra quando o
componente realmente precisa de interatividade/hooks (os hooks de query são client — note o
`"use client"` no topo). Manter os client components pequenos e nas folhas da árvore reduz o
JavaScript enviado ao navegador. No Next 15, `params`/`searchParams`/`cookies()`/`headers()` são
**assíncronos** — sempre `await`.
