# LuxClin Frontend

Next.js 15 SaaS de gestão de clínicas. App Router com padrão BFF: toda chamada de API passa por
`/api/proxy/[...path]`, que injeta o token da sessão no servidor.

Stack: Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS v4, Radix/shadcn em
`src/shared/ui/primitives/`, TanStack Query v5, React Hook Form + Zod, Zustand, Playwright.

## Comandos

```bash
npm run dev       # servidor de desenvolvimento na :3000
npm run build     # build de produção
npm run lint      # eslint
npm run typecheck # tsc --noEmit
npm run test:e2e       # E2E contra o next dev — para iterar em poucos specs
npm run test:e2e:prod  # E2E contra o build de produção — para veredito de suíte inteira
```

O E2E não precisa de backend: o `webServer` do Playwright sobe o stub (`tests/e2e/stub/`). Se a
:3000 estiver ocupada, use `E2E_PORT=3001`, senão o `reuseExistingServer` reaproveita o servidor
errado. Para fechar o gate use `test:e2e:prod`: a instabilidade em paralelo vem do `next dev`
compilando sob demanda, então serializar com `--workers=1` trata o sintoma errado.

## Documentação

O **porquê** de cada decisão, com os detalhes, está em [`docs/arquitetura/`](docs/arquitetura/README.md).
Em divergência entre a documentação e o código, o código na `develop` vence e a documentação é
corrigida.

| Assunto | Documento |
|---|---|
| Camadas e fronteiras de import | [01-fsd.md](docs/arquitetura/01-fsd.md) |
| Proxy BFF e cliente `api()` | [02-bff-proxy-api.md](docs/arquitetura/02-bff-proxy-api.md) |
| TanStack Query, Zustand, promoção de hook | [03-dados-estado.md](docs/arquitetura/03-dados-estado.md) |
| Formulários | [04-formularios.md](docs/arquitetura/04-formularios.md) |
| Sessão, cookies e refresh | [05-autenticacao-sessao.md](docs/arquitetura/05-autenticacao-sessao.md) |
| Tokens, primitivas, gráficos, AppShell | [06-design-system.md](docs/arquitetura/06-design-system.md) |
| Testes E2E | [07-testes-e2e.md](docs/arquitetura/07-testes-e2e.md) |
| Fuso da clínica | [08-fuso-da-clinica.md](docs/arquitetura/08-fuso-da-clinica.md) |
| Gate de hidratação | [09-gate-de-hidratacao.md](docs/arquitetura/09-gate-de-hidratacao.md) |
| Ritual assistido, por dentro | [.claude/docs/dev-workflow.md](.claude/docs/dev-workflow.md) |

## Ritual assistido (trava de review/QA)

Toda tarefa de desenvolvimento não trivial passa por um ritual com trava, aplicada por um **Stop hook**
(`.claude/scripts/dev-gate.mjs`). Detalhes em [.claude/docs/dev-workflow.md](.claude/docs/dev-workflow.md).

- **Antes da primeira edição de código de produção**, incluindo ao sair do modo plano com plano
  aprovado, **pergunte ao desenvolvedor**, em pt-BR, se a tarefa passa pelo ritual (`/implement`) ou
  não. Plano aprovado **não** inicia o ritual sozinho.
- **Comandos**: `/implement` → `/review` → `/fix` → `/qa` → `/done`.
- **Papéis**: o Main Agent implementa **só código de produção**; o `qa-tester` **escreve e roda os
  testes**; o `code-reviewer` revisa (read-only); o **humano revisa o diff e commita cada checkpoint
  na mão**. O agente **nunca roda git**, e commit não leva `Co-Authored-By`. Base: `develop`.
- **Tag de status obrigatória**: enquanto a tarefa estiver ativa (de `/implement` até `/done`), **toda**
  mensagem que devolve o turno ao humano termina com exatamente uma tag, em linha própria:
  - `STATUS: PRONTO` — declara a tarefa concluída. Emitida **só** pelo `/done`, com os dois gates verdes.
  - `STATUS: EM_ANDAMENTO` — qualquer outra parada (pergunta, pedido de commit, pausa no meio).
- As tags são literais, nunca traduzidas. A comunicação com o desenvolvedor é sempre em pt-BR.

## Regras obrigatórias

Estas valem para todo arquivo novo. Cada uma está explicada no documento indicado.

**Arquitetura (FSD)** — `app` importa de `features` e `shared`; `features/<slice>` importa **só** de
`shared`, nunca de outra slice; `shared` não importa de ninguém acima. Precisa de algo de outra
feature? Extraia para `shared/`. Componente de feature tem no máximo 220 linhas.

```
src/
├── app/        # rotas e route handlers: (private), (public), (client), api/
├── features/   # uma pasta por domínio: components/ hooks/ actions/ schemas/
└── shared/     # api/ hooks/ lib/ providers/ stores/ types/ ui/
```

**Props sempre `Readonly<>`** — `}: Readonly<LuxStatCardProps>) {`, inclusive em feature. Props são
dado do pai; a anotação transforma mutação acidental em erro de compilação.

**Nomes de arquivo e pasta em inglês.** Componentes `PascalCase.tsx`, hooks `useAlgo.ts`, utilitários
e tipos em camelCase, pastas `kebab-case`, stores `kebab-case` com sufixo `-store`, schemas em
`schemas/index.ts`.

**Nunca use `fetch`.** Toda chamada autenticada vai pelo cliente `api()`, que trata 401 e refresh:

```ts
import { api } from "@/shared/api";
const response = await api("/api/proxy/api/v1/some-resource");
```

**Módulo server-only abre com `import "server-only";`** — qualquer coisa que toque `next/headers`,
`next/server`, `node:*` ou `serverApi`. É por isso que `@/shared/api` não reexporta `serverApi`:
Server Component importa de `@/shared/api/server`.

**Dados sempre por TanStack Query**, em `features/<feature>/hooks/`. Query key segue
`["resource", ...filtros]`; mutation invalida por key no `onSuccess`. Nenhum fetch em componente.
Quando uma segunda feature precisa do mesmo endpoint, o hook é promovido a `shared/hooks/` — nunca
importado entre slices. Erro de API se identifica pelo `code`, nunca pela mensagem.

**Formulários com React Hook Form + Zod** via `@hookform/resolvers/zod`. Schema em
`features/<feature>/schemas/index.ts`, exportando o tipo inferido junto.

**UI sempre pelo barrel `@/shared/ui`**, nunca de `@/shared/ui/primitives/*` — o ESLint barra, e só
arquivos dentro de `src/shared/ui/` são isentos. Gráficos são a exceção: vêm de
`@/shared/ui/charts`, um segundo ponto de entrada que mantém o `recharts` fora do bundle das telas
que não têm gráfico.

**Cor, tipografia e espaçamento saem dos tokens** de `src/app/globals.css`. Nada de hex nem de valor
mágico em componente. Três armadilhas:

- `bg-accent` sem degrau é o alias neutro do shadcn, não a família Sage (`bg-accent-600`).
- `text-h3`, `text-stat` e `text-caption` já definem `color`. Usar um utilitário de cor ao lado deixa
  o resultado na mão da ordem do CSS gerado, não da ordem do `className` — se precisa de cor
  diferente, use o degrau explícito e não o token tipográfico.
- **Utilitário de token com nome próprio entra em dois lugares**: o `@utility` em `globals.css` **e**
  os `classGroups` do `extendTailwindMerge` em `src/shared/lib/utils.ts`. Sem a segunda metade, o
  `tailwind-merge` classifica a classe como cor e a **remove do DOM** — sem erro de compilação, sem
  lint e sem teste vermelho.

**Formulário que existe no HTML do servidor leva `method="post"` e submit travado até hidratar**
(`useHydrated`), senão o navegador submete nativamente e serializa a senha na URL. Botão de ação
imediata no SSR leva só `disabled={!hydrated}`. Formulário com `action={serverAction}` **não** pode
ser gateado.

**Miudezas** — ícones por `lucide-react`; toasts por `sonner`; tema por `next-themes`; classes
condicionais por `cn()`; nenhum `console.log` sobrevive a commit.
