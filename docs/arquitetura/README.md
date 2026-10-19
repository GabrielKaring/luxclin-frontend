# Arquitetura do Luxclin Frontend

Documentação dos padrões arquiteturais do projeto: **por que** cada decisão foi tomada e **como**
ela funciona por dentro, sempre apontando para os arquivos reais do código.

## Documentos

| # | Documento | Tema central |
|---|-----------|--------------|
| 0 | [Diagramas de arquitetura](00-diagramas.md) | Camada visual: camadas FSD, sessão, fluxo de dados e CI |
| 1 | [Feature-Sliced Design](01-fsd.md) | Camadas `app`/`features`/`shared` e fronteiras de import |
| 2 | [BFF proxy e cliente `api()`](02-bff-proxy-api.md) | Token server-side, `API_URL` em runtime, API fora do ar e refresh transparente |
| 3 | [Dados e estado](03-dados-estado.md) | TanStack Query para dados do servidor; store só para estado de UI |
| 4 | [Formulários](04-formularios.md) | React Hook Form + Zod por feature |
| 5 | [Autenticação e sessão](05-autenticacao-sessao.md) | Cookies httpOnly e proteção de rotas no middleware |
| 6 | [Design System Luxclin](06-design-system.md) | Tokens Tailwind v4, primitivas Lux* e o barrel `@/shared/ui` |
| 7 | [Testes unitários com Jest](07-testes-unitarios.md) | Estratégia, regra de volume, cobertura mínima de 25%, execução local e na CI |
| 8 | [Fuso horário da clínica](08-fuso-da-clinica.md) | Por que o produto exibe o relógio da clínica, no portal e na agenda, e quando o rótulo aparece |
| 9 | [Gate de hidratação](09-gate-de-hidratacao.md) | Por que formulário no HTML do servidor trava o submit até o JavaScript ligar |
| 10 | [Imagem de produção e deploy](10-imagem-e-deploy.md) | Dockerfile standalone, boot recusado sem `API_URL` e o pipeline que publica a `main` na VPS |
| 11 | [Observabilidade](11-observabilidade.md) | Erros do servidor e do navegador no Sentry sem dados pessoais, o túnel `/monitoring` e os source maps no build |

Os documentos citam caminhos reais (ex.: `src/shared/api/client.ts`) — em caso de divergência
entre a documentação e o código, o código na `develop` é a fonte da verdade e a documentação deve
ser atualizada.

## Stack

- **Next.js 15** (App Router) + **React 19**, TypeScript em modo `strict`
- **Tailwind CSS v4** com design tokens em `src/app/globals.css`
- **TanStack Query v5** (dados do servidor); estado de UI em `useState`, sem store hoje
- **React Hook Form + Zod** (formulários)
- **Radix UI / shadcn/ui** como base das primitivas (`src/shared/ui/primitives/`)
- **Jest** com jsdom e Testing Library (testes unitários)

## Convenções que valem para tudo

- Nomes de arquivos e pastas **em inglês**; textos exibidos ao usuário em pt-BR.
- Componentes `PascalCase.tsx`; hooks `use*` em camelCase; pastas `kebab-case`;
  stores `kebab-case` com sufixo `-store`.
- Imports via path alias `@/*`; componentes de UI sempre pelo barrel `@/shared/ui`.
- Ícones via `lucide-react`; toasts via `sonner`; classes condicionais via `cn()`
  (`src/shared/lib/utils.ts`).
- Comandos: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`
  (e `npm run test:coverage` para a suíte com o mínimo de cobertura).

## Outros documentos

- [Deploy do frontend](../deploy.md): o que o front publica e onde está cada parte, no
  [documento 10](10-imagem-e-deploy.md) e na seção 14 do `docs/deploy.md` do backend.
- [Especificação de requisitos](https://github.com/GabrielKaring/luxclin-backend/tree/develop/docs/requisitos):
  mantida no repositório do backend.
