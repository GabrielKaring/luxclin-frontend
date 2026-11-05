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

O projeto segue o **Feature-Sliced Design (FSD) adaptado**: das camadas do FSD ficam só três, `app`, `features` e `shared`. Não há `entities/`, `widgets/` nem `pages/`. As rotas do Next ocupam o papel de `app` e de `pages`, e os tipos de domínio (paciente, agendamento, profissional e o resto) moram em `shared/types`, onde qualquer feature pode usá-los sem depender de outra.

```
src/
├── app/                # Next.js App Router: rotas, layouts e route handlers
│   ├── (public)/       # Sem autenticação: login, registro, onboarding, senha, confirmação de agendamento
│   ├── (private)/      # Área da clínica, exige sessão
│   ├── (client)/       # Portal do paciente (portal/)
│   └── api/            # Route handlers: proxy/[...path] (BFF) e auth/ (refresh-token, session-expired)
├── features/           # Uma fatia por domínio, espelhando o backend
│   └── <feature>/      # components/, hooks/, lib/, schemas/ e actions/, conforme a fatia precisa
├── shared/             # Código sem dono de domínio
│   ├── api/            # Cliente api() com refresh do token, leitura de erros da API e serverApi
│   ├── hooks/          # Hooks de dados e de tela usados por mais de uma feature
│   ├── lib/            # Utilitários (sessão, proxy, rotas, formatadores, cn)
│   ├── providers/      # Globais (TanStack Query, tema, toasts) e de área (permissões, fuso, cobrança da clínica)
│   ├── types/          # Tipos de domínio e globais
│   └── ui/             # Design system: primitives/, components/, layout/ e charts/, com barrel em index.ts
├── middleware.ts       # Proteção de rotas pela sessão e CSP com nonce por requisição
└── instrumentation*.ts # Sentry no servidor e no navegador
```

As fatias de `features/` hoje são `analytics`, `appointment-confirmation`, `appointments`, `auth`, `billing`, `client-portal`, `client-privacy`, `clinic-settings`, `dashboard`, `financial`, `medical-records`, `onboarding`, `patients`, `procedures`, `professionals`, `rooms`, `setup-tour`, `team-permissions` e `users`. O detalhe das camadas e o porquê das regras estão em [`docs/arquitetura/01-fsd.md`](docs/arquitetura/01-fsd.md).

### Regras de importação

A direção é sempre de cima para baixo:

- **app/** pode importar de `features/` e de `shared/`, e não guarda regra de negócio: a página compõe o que a feature entrega
- **features/** importa só de `shared/`, **nunca** de outra feature; o que duas features precisam vai para `shared/`
- **shared/** não importa de `features/` nem de `app/`

### Cliente HTTP

O navegador não fala com o backend: toda chamada de dados vai ao proxy do próprio Next, em `/api/proxy/...`, que encaminha à `API_URL` com o token do cookie httpOnly. Como as rotas do backend começam em `/api/v1`, a URL completa fica `/api/proxy/api/v1/...`. Detalhes em [`docs/arquitetura/02-bff-proxy-api.md`](docs/arquitetura/02-bff-proxy-api.md).

**Sempre** use o `api()` de `@/shared/api` para chamadas protegidas, porque ele renova o token automaticamente:

```typescript
import { api } from "@/shared/api";

const response = await api("/api/proxy/api/v1/appointments");
```

Server Component importa o `serverApi` de `@/shared/api/server`, que não é reexportado pelo `@/shared/api`.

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

## Autoria e metodologia

- [`AUTORIA.md`](AUTORIA.md): autor, contexto acadêmico, o que é de terceiros e como o assistente de IA foi usado.
- [`LICENCAS-TERCEIROS.md`](LICENCAS-TERCEIROS.md): as dependências com a licença de cada uma e como regenerar a lista.
- [Metodologia](https://github.com/GabrielKaring/luxclin-backend/blob/main/docs/metodologia.md): o processo de desenvolvimento do sistema, documentado no repositório do backend.

O código é proprietário, com todos os direitos reservados: pode ser lido e avaliado, sem permissão de reuso, cópia, modificação ou distribuição. O texto está em [`LICENSE`](LICENSE).

## Fluxo de contribuição (Git Flow)

1. Crie uma branch a partir de `develop`: `git checkout -b feat/nome-da-feature`
2. Faça seus commits com mensagens descritivas em português
3. Abra um Pull Request para `develop`
4. O merge só é liberado após aprovação de code review e CI passando
5. Commits diretos em `main` e `develop` são bloqueados
