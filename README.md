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
| Estado UI | `useState` local (sem store hoje) |
| Formulários | React Hook Form + Zod |
| Gerenciador | npm |

## Pré-requisitos

- Node.js 22+
- npm (vem com o Node.js)

## Como rodar localmente

```bash
# 1. Clone o repositório
git clone <url-do-repositorio>
cd luxclin-frontend

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env.local
# Edite .env.local com suas configurações
# API_URL é o endereço da API, lido só no servidor; sem ela, fora de produção, vale http://localhost:8000
# SENTRY_DSN e NEXT_PUBLIC_SENTRY_DSN são opcionais; vazias, nada vai ao Sentry
# NEXT_PUBLIC_REVERB_KEY, _HOST, _PORT e _SCHEME ligam o aviso em tempo real; no Sail do backend,
# luxclin-local-key, localhost, a FORWARD_REVERB_PORT do .env do backend (8080 por padrão, outra
# numa worktree) e http. Sem a chave ou sem o host, a tela consulta a cada 15s

# 4. Suba o servidor de desenvolvimento
npm run dev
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
| `npm run dev` | Servidor de desenvolvimento com Turbopack |
| `npm run build` | Build de produção |
| `npm start` | Inicia o build local com `next start` (o Next avisa que, com `output: standalone`, produção roda `node .next/standalone/server.js`, que é o que a imagem faz) |
| `npm run lint` | Executa ESLint |

## Deploy

Cada commit da `main` que passa no CI vira uma imagem `ghcr.io/gabrielkaring/luxclin-frontend` com a tag do SHA e é publicado na VPS pelo `.github/workflows/deploy.yml`. Em produção a `API_URL` é obrigatória: sem ela o servidor não sobe e o deploy volta à versão anterior (no primeiro deploy do front não há versão anterior: o deploy falha e o front segue fora do ar). A porta de entrada é o [`docs/deploy.md`](docs/deploy.md), que aponta onde está cada parte: imagem, pipeline, secrets e a limpeza do GHCR em [`docs/arquitetura/10-imagem-e-deploy.md`](docs/arquitetura/10-imagem-e-deploy.md); o runbook da VPS no `docs/deploy.md` do repositório do backend.

## Observabilidade

Erros do servidor e do navegador vão ao projeto `luxclin-frontend` do Sentry quando há DSN, sem dados pessoais e com os source maps enviados no build do deploy. Variáveis, o secret do build, o túnel `/monitoring` e o que ligar no projeto estão em [`docs/arquitetura/11-observabilidade.md`](docs/arquitetura/11-observabilidade.md). Não rode o `@sentry/wizard`: ele reescreve a configuração e liga a coleta de dados pessoais.

## Testes

A suíte é unitária, em Jest com jsdom e Testing Library, e roda sem servidor nenhum no ar. Os testes ficam ao lado do código em `src/` (`*.test.ts` e `*.test.tsx`) e os helpers em `tests/support/`.

```bash
npm test                                  # suíte inteira
npx jest src/shared/lib/cpf.test.ts       # um arquivo
npm run test:coverage                     # suíte inteira com cobertura; reprova abaixo de 25% das linhas
```

Um caso por regra de comportamento, só o necessário. Estratégia, regra de volume e o que fica de fora em [`docs/arquitetura/07-testes-unitarios.md`](docs/arquitetura/07-testes-unitarios.md).

## Requisitos

A especificação de requisitos do sistema é mantida no repositório do backend: [`luxclin-backend/docs/requisitos`](https://github.com/GabrielKaring/luxclin-backend/tree/develop/docs/requisitos).

## Fluxo de contribuição (Git Flow)

1. Crie uma branch a partir de `develop`: `git checkout -b feat/nome-da-feature`
2. Faça seus commits com mensagens descritivas em português
3. Abra um Pull Request para `develop`
4. O merge só é liberado após aprovação de code review e CI passando
5. Commits diretos em `main` e `develop` são bloqueados
