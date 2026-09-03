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
│   ├── (public)/    # rotas sem autenticação (login, registro, landing)
│   └── api/         # route handlers (BFF proxy, auth)
├── features/   # uma fatia por domínio (camada do meio)
│   └── <feature>/
│       ├── components/   # UI da feature
│       ├── hooks/        # TanStack Query (fetch + mutations)
│       ├── actions/      # server actions (quando necessário)
│       └── schemas/      # schemas Zod da feature
└── shared/     # código sem dono de domínio (camada de baixo)
    ├── api/         # cliente HTTP api()
    ├── lib/         # utilitários (session, proxy, cn())
    ├── providers/   # context providers
    ├── stores/      # Zustand (estado de UI)
    ├── types/       # tipos globais
    └── ui/          # primitivas, componentes e layout compartilhados
```

Features existentes: `appointments`, `auth`, `client-portal`, `client-privacy`, `clinic-settings`, `dashboard`, `equipment`, `financial`, `medical-records`, `onboarding`, `patients`, `procedures`, `professionals`, `rooms`, `users` — espelhando os domínios do backend.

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

## Limites de tamanho

Componentes de feature têm limite de **220 linhas**. Não é estética: um componente que passa disso
está acumulando responsabilidades (busca de dados + regras + apresentação) e deve ser dividido —
tipicamente extraindo hooks ou subcomponentes.

## Nomenclatura

Tudo em inglês. Componentes `PascalCase.tsx` (`NovoPacienteDrawer.tsx` é a exceção histórica que
confirma a regra — novos componentes seguem inglês), hooks `use*.ts` (`usePatients.ts`), schemas
em `schemas/index.ts`, stores `kebab-case` com sufixo `-store` (`ui-store.ts`), pastas
`kebab-case`. Imports pelo alias `@/*` — nunca cadeias de `../../..` cruzando fronteira de camada.
