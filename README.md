# Luxclin – Frontend

Frontend da plataforma SaaS B2B **Luxclin**, desenvolvida para modernizar a gestão operacional de clínicas estéticas de pequeno e médio porte.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 15 (App Router) |
| Linguagem | TypeScript (strict) |
| Estilização | Tailwind CSS v4 |
| Componentes | shadcn/ui + Radix UI |
| Autenticação | Tokens Laravel Passport em cookies httpOnly (refresh transparente) |
| Estado servidor | TanStack Query v5 |
| Estado UI | Zustand v5 |
| Formulários | React Hook Form + Zod |
| Gerenciador | pnpm |

## Pré-requisitos

- Node.js 20+
- pnpm 9+

## Como rodar localmente

```bash
# 1. Clone o repositório
git clone <url-do-repositorio>
cd luxclin-frontend

# 2. Instale as dependências
pnpm install

# 3. Configure as variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas configurações

# 4. Suba o servidor de desenvolvimento
pnpm dev
```

A aplicação estará disponível em `http://localhost:3000`.

## Arquitetura

O projeto segue o padrão **Feature-Sliced Design (FSD)** com três camadas principais dentro de `src/`:

```
src/
├── app/            # Rotas, layouts e API Routes (Next.js App Router)
│   ├── (public)/   # Área pública (landing, login, registro)
│   └── (private)/  # Área privada (requer autenticação)
├── features/       # Módulos de negócio independentes
│   ├── auth/
│   ├── agendamentos/
│   ├── pacientes/
│   ├── financeiro/
│   ├── profissionais/
│   ├── dashboard/
│   └── landing/
└── shared/         # Código reutilizável sem dependência de negócio
    ├── api/        # Cliente HTTP com refresh token automático
    ├── config/     # Configuração de auth
    ├── lib/        # Utilitários (formatadores, cn)
    ├── providers/  # Providers globais (TanStack, Theme, Sonner)
    ├── stores/     # Estado UI com Zustand
    ├── types/      # Tipos globais TypeScript
    └── ui/         # Design system (shadcn/ui + barrel exports)
```

### Regras de importação

- **app/** pode importar de `@/shared/ui`, `@/features/*/components`
- **features/** pode importar de `@/shared/*`, **nunca** entre features
- **shared/** importa apenas de bibliotecas externas

### Cliente HTTP

**Sempre** use o `api()` de `@/shared/api` para chamadas protegidas — ele gerencia o refresh token automaticamente:

```typescript
import { api } from "@/shared/api";

const response = await api("/api/proxy/v1/appointments");
```

### Componentes UI

**Sempre** importe de `@/shared/ui` (barrel export), nunca dos primitivos diretamente:

```typescript
// ✅ Correto
import { Button, Card, CardContent } from "@/shared/ui";

// ❌ Errado
import { Button } from "@/shared/ui/primitives/button";
```

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento com Turbopack |
| `pnpm build` | Build de produção |
| `pnpm start` | Inicia servidor de produção |
| `pnpm lint` | Executa ESLint |

## Fluxo de contribuição (Git Flow)

1. Crie uma branch a partir de `develop`: `git checkout -b feat/nome-da-feature`
2. Faça seus commits com mensagens descritivas em português
3. Abra um Pull Request para `develop`
4. O merge só é liberado após aprovação de code review e CI passando
5. Commits diretos em `main` e `develop` são bloqueados
