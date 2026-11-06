# 1. Feature-Sliced Design (FSD)

## O problema que o padrão resolve

Em projetos React sem estrutura imposta, o acoplamento cresce em silêncio: um componente de
"pacientes" importa um hook de "agendamentos", que importa um utilitário de "financeiro" — e em
pouco tempo nenhuma feature pode ser alterada (ou removida) sem quebrar as outras. O FSD resolve
isso transformando fronteiras de import em **regra de arquitetura**, não em bom senso individual.

## As três camadas

```
src/
├── app/        # Next.js App Router — rotas, layouts, route handlers (camada de cima)
│   ├── (private)/   # rotas protegidas — cada pasta mapeia para uma feature
│   ├── (public)/    # rotas sem autenticação (login, registro, onboarding, senha); a raiz só redireciona para /login
│   ├── (client)/    # portal do paciente
│   └── api/         # route handlers (BFF proxy, auth)
├── features/   # uma fatia por domínio (camada do meio)
│   └── <feature>/
│       ├── components/   # UI da feature
│       ├── hooks/        # TanStack Query (fetch + mutations)
│       ├── lib/          # regras e utilitários da feature
│       ├── actions/      # server actions (quando necessário)
│       └── schemas/      # schemas Zod da feature
└── shared/     # código sem dono de domínio (camada de baixo)
    ├── api/         # cliente HTTP api()
    ├── hooks/       # hooks usados por mais de uma feature
    ├── lib/         # utilitários (session, proxy, cn())
    ├── providers/   # globais (TanStack Query, tema, toasts) e de área (permissões, fuso, cobrança)
    ├── types/       # tipos globais
    └── ui/          # primitivas, componentes e layout compartilhados
```

Features existentes: `analytics`, `appointment-confirmation`, `appointments`, `auth`, `billing`, `client-portal`, `client-privacy`, `clinic-settings`, `dashboard`, `financial`, `medical-records`, `onboarding`, `patients`, `procedures`, `professionals`, `rooms`, `setup-tour`, `team-permissions`, `users` — espelhando os domínios do backend.

## As regras de import (a parte que importa)

A direção permitida é sempre **de cima para baixo**:

- `app` pode importar de `features` e `shared`.
- `features/<slice>` pode importar **apenas de `shared`** — nunca de outra feature.
- `shared` não importa de ninguém acima (nem `features`, nem `app`).

E as consequências práticas:

- **Precisa de algo de outra feature?** Não importe — **extraia para `shared/`**. Se dois domínios
  precisam do mesmo código, esse código não pertence a nenhum dos dois.
- **`app/` não contém lógica de negócio.** Uma page de `app/(private)/patients/` monta o layout e
  compõe componentes de `features/patients/` — a inteligência mora na feature.
- Como cada feature só depende de `shared`, ela pode ser entendida, testada e até deletada
  isoladamente — o custo de mudança fica proporcional ao tamanho da feature, não do projeto.

## Props são sempre `Readonly<>`

Todo componente React do projeto, slice de feature inclusive, desestrutura props anotadas com
`Readonly<>`: `}: Readonly<LuxStatCardProps>) {`, e `}: Readonly<{ appointments: Appointment[] }>) {`
quando o tipo é inline.

Props são dado do pai, nunca do filho para escrever: a anotação transforma um `props.items.push(...)`
acidental em erro de compilação, em vez de uma mutação que o pai nunca vê. É a forma dominante no
projeto (110 de 116 componentes) e o Sonar sinaliza cada exceção.

## Módulo que só roda no servidor abre com `import "server-only";`

Qualquer módulo que leia a sessão ou uma API exclusiva do servidor, ou seja, qualquer coisa que
toque `next/headers`, `next/server`, `node:*` ou `serverApi`, começa com `import "server-only";`.

Sem isso, um import acidental a partir de um client component falha lá no fundo do bundler; com
isso, o erro nomeia o arquivo culpado. O conjunto atual: `client-ip.ts`, `proxy.ts`,
`auth-tokens.ts`, `get-session.ts`, `get-current-user.ts`, `require-session.ts` e
`shared/api/server.ts`.

É por isso que `@/shared/api` **não** reexporta o `serverApi`: Server Component importa de
`@/shared/api/server`.

## Limites de tamanho

Componentes de feature têm limite de **220 linhas**. Não é estética: um componente que passa disso
está acumulando responsabilidades (busca de dados + regras + apresentação) e deve ser dividido —
tipicamente extraindo hooks ou subcomponentes.

## Nomenclatura

Tudo em inglês. Componentes `PascalCase.tsx` (`NovoPacienteDrawer.tsx` é a exceção histórica que
confirma a regra — novos componentes seguem inglês), hooks `use*.ts` (`usePatients.ts`), schemas
em `schemas/index.ts`, pastas `kebab-case`. Imports pelo alias `@/*` — nunca cadeias de
`../../..` cruzando fronteira de camada.
