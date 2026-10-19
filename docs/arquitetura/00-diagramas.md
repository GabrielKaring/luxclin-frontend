# Diagramas de Arquitetura — Frontend

> **Destino:** `luxclin-frontend/docs/arquitetura/00-diagramas.md`
>
> Complementa em diagrama o que os arquivos `01-fsd.md` a `09-gate-de-hidratacao.md` descrevem em prosa. As views que cruzam os dois repositórios — contexto e container C4, modelo de dados, fluxos de negócio ponta a ponta, ciclo de vida do agendamento — vivem no **backend**, em `docs/arquitetura/00-diagramas.md` e nas views C4 (`10-c4-contexto.md`, `11-c4-container.md`), para não duplicar e divergir.
>
> Reflete o código em **2026-10-08**.

---

## 1. Camadas — Feature-Sliced Design

```mermaid
graph TB
    subgraph L1["app/ — camada superior"]
        priv["(private)/<br/>dashboard · appointments<br/>patients · patients/[id]<br/>patients/[id]/records<br/>professionals · procedures<br/>rooms · equipment<br/>financial · settings"]
        pub["(public)/<br/>landing · login · onboarding<br/>set-password · forgot-password<br/>reset-password · session-unavailable"]
        cli["(client)/<br/>portal · portal/booking<br/>portal/appointments · portal/history<br/>portal/profile · portal/privacy"]
        apiroutes["api/<br/>proxy/[...path]<br/>auth/refresh-token"]
    end

    subgraph L2["features/ — um slice por domínio (❌ sem import cross-feature)"]
        f["appointments · auth · patients<br/>professionals · procedures · rooms<br/>financial · dashboard<br/>medical-records · clinic-settings<br/>client-portal · client-privacy<br/>onboarding · team-permissions · users"]
        fint["estrutura de cada slice:<br/>components/ · hooks/ (TanStack Query)<br/>schemas/ (Zod) · actions/ · lib/"]
        f --- fint
    end

    subgraph L3["shared/ — camada inferior (❌ nunca importa features ou app)"]
        sapi["api/<br/>client.ts (api()) · server.ts<br/>parseApiError · parseFieldErrors · lookups"]
        sui["ui/<br/>primitives (shadcn) · components · layout"]
        slib["lib/ (session, cn)"]
        sprov["providers/"]
        stypes["types/"]
    end

    L1 ==>|pode importar| L2
    L2 ==>|pode importar| L3
    L1 ==>|pode importar| L3

    classDef top fill:#ede9fe,stroke:#7c3aed,color:#2e1065
    classDef mid fill:#dbeafe,stroke:#2563eb,color:#1e3a5f
    classDef bot fill:#dcfce7,stroke:#16a34a,color:#14532d
    class priv,pub,cli,apiroutes top
    class f,fint mid
    class sapi,sui,slib,sprov,stypes bot
```

**Regras obrigatórias**

- `app` → pode importar `features` e `shared`.
- `features/<slice>` → **somente** `shared`. Nunca outro slice.
- `shared` → não importa nada acima.
- Lógica compartilhada entre features sobe para `shared/`.
- Componente de feature: máximo 220 linhas.
- Nunca `fetch` direto — sempre o cliente `api()`.

---

## 2. Sessão e o BFF Proxy

O browser nunca fala direto com o Laravel. Os tokens ficam em cookies `httpOnly`, inacessíveis ao JavaScript da página, e quem injeta o `Authorization` é o route handler.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Route handler (server)
    participant L as API Laravel

    B->>N: POST login
    N->>L: POST /api/v1/auth/login
    L-->>N: access_token (1h) + refresh_token (7d)
    N-->>B: Set-Cookie httpOnly

    Note over B,L: Requisição autenticada

    B->>N: GET /api/proxy/api/v1/appointments
    N->>N: lê o cookie e monta o header
    N->>L: + Authorization: Bearer
    L-->>N: { data: [...] }
    N-->>B: 200

    Note over B,L: Token expirado

    B->>N: GET /api/proxy/...
    N->>L: Bearer expirado
    L-->>N: 401
    N-->>B: 401
    B->>N: POST /api/auth/refresh-token
    N->>L: POST /api/v1/auth/refresh
    L-->>N: novos tokens
    N-->>B: cookies atualizados + retry transparente
```

O proxy repassa método, query string e body sem interpretar — inclusive com `duplex: "half"` para streaming. A única coisa que ele acrescenta é o header de autorização.

**Renovação única sob concorrência ([LUX-217](https://gabhenkar.atlassian.net/browse/LUX-217), mergeada em 2026-09-02).** Trocar de rota com o acesso vencido disparava duas renovações em paralelo, e a segunda apresentava um refresh token que a primeira já havia rotacionado. O `shared/lib/auth-tokens.ts` passou a resolver isso com dois mapas em memória:

- `inFlight` — uma renovação por refresh token. Quem chega enquanto outra está em curso recebe **a mesma Promise**, em vez de abrir a sua.
- `issued` — o par recém-emitido fica retido por `REFRESH_RETENTION_MS` (2s), então quem reapresenta o token já rotacionado dentro dessa janela recebe o par novo em vez de tomar 401.

Isso conversa com a janela de graça do próprio backend (`auth.refresh_grace_seconds`): os dois lados existem para que renovações concorrentes não derrubem uma sessão viva.

---

## 3. Fluxo de dados de uma tela

```mermaid
graph LR
    page["app/(private)/appointments/page.tsx"] --> view["AgendaView<br/>AgendaToolbar · AgendaGrid"]
    view --> hook["hooks/useAppointments.ts<br/>TanStack Query v5"]
    view --> drawer["NewAppointmentDrawer<br/>EditAppointmentDrawer"]
    drawer --> rhf["React Hook Form"]
    rhf --> zod["schemas/index.ts (Zod)"]
    drawer --> hook
    hook --> apic["shared/api → api()"]
    apic --> proxy["/api/proxy/api/v1/appointments"]
    proxy --> laravel["API Laravel"]

    hook -.->|"invalidateQueries<br/>após mutation"| hook
    apic -.->|"401 → refresh + retry"| refresh["/api/auth/refresh-token"]
    apic --> err["lib/errors.ts<br/>parseFieldErrors"]
    err --> rhf

    classDef fe fill:#dbeafe,stroke:#2563eb,color:#1e3a5f
    class page,view,hook,drawer,rhf,zod,apic fe
```

O erro `422` da API volta com `details` na forma `campo` ou `campo.INDICE.SUBCAMPO`; o `parseFieldErrors` traduz isso para o `setError` do React Hook Form, então validação de backend aparece no campo certo do formulário sem tratamento manual em cada tela.

---

## 4. Vocabulário de status: o front renomeia `pending`

```mermaid
graph LR
    subgraph api["API Laravel — AppointmentStatus"]
        a1["pending"]
        a2["confirmed"]
        a3["in_progress"]
        a4["completed"]
        a5["cancelled"]
        a6["no_show"]
    end

    subgraph ui["Modelo de UI — Appointment['status']"]
        u1["scheduled"]
        u2["confirmed"]
        u3["in_progress"]
        u4["completed"]
        u5["cancelled"]
        u6["no_show"]
    end

    a1 -->|"mapStatus() renomeia"| u1
    a2 --> u2
    a3 --> u3
    a4 --> u4
    a5 --> u5
    a6 --> u6

    classDef warn fill:#fef3c7,stroke:#d97706,color:#78350f
    class a1,u1 warn
```

`features/appointments/lib/normalize.ts` traduz `pending` para **`scheduled`**; os outros cinco valores passam intactos, e qualquer valor desconhecido também cai em `scheduled`. Portanto `scheduled` na `AgendaGrid`, na `StatusLegend` e no `LuxStatusBadge` é o `pending` do backend. É o mapeamento a ter em mente ao ler o código de tela.

---

## 5. CI

```mermaid
flowchart TD
    A(["push ou PR em main/develop<br/>concurrency: cancela runs anteriores<br/>da mesma ref"]) --> D{"PR em draft?"}
    D -->|Sim| X["Os três jobs pulados"]
    D -->|Não| B["Job: Lint, Typecheck e Build<br/>Node 22 · npm ci<br/>lint · typecheck · build de produção"]

    D -->|Não| U["Job: Testes unitários<br/>npm run test:coverage<br/>mínimo de 25% de linhas<br/>upload de coverage/lcov.info"]

    U --> G{"PR para a develop<br/>ou push na main?"}
    G -->|PR| H["Job: SonarCloud Analysis<br/>fetch-depth: 0 · baixa o lcov<br/>espera o quality gate"]
    G -->|Push| P["Job: SonarCloud Analysis<br/>fetch-depth: 0 · baixa o lcov<br/>não espera o quality gate"]
    G -->|Não| S["Job pulado<br/>PR para a main, push na develop"]

    B --> I(["CI concluída"])
    U --> I
    H --> I
    P --> I
    S --> I
    X --> I

    classDef gate fill:#ede9fe,stroke:#7c3aed,color:#2e1065
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#14532d
    class B,U,H gate
    class I,P,S,X ok
```

Os três jobs reprovam de verdade: `Lint, Typecheck e Build` quando o ESLint, o `tsc --noEmit` ou o build de produção falham, `Testes unitários` quando um teste falha ou a cobertura de linhas fica abaixo de 25%, e `SonarCloud Analysis`, no pull request, quando o quality gate Sonar way reprova (`sonar.qualitygate.wait=true`), o que inclui menos de 80% de cobertura no código novo (linhas e ramificações). Os 25% são sobre o total de `src/` e quem cobra é o Jest; os 80% são só sobre o código novo e quem cobra é o Sonar. No pull request, o gate avalia o código novo do PR e bloqueia o merge; no push na `main`, o scan passa `-Dsonar.qualitygate.wait=false`, e o gate avalia o código novo da branch, pelo período de código novo configurado no painel, e só informa no painel, sem deixar o job vermelho. O gate da `main` pode reprovar por um acúmulo que nenhum PR isolado reprovaria: PRs pequenos não são cobrados, a soma deles é. Detalhes em [`07-testes-unitarios.md`](07-testes-unitarios.md#quality-gate-do-sonarcloud). O Sonar roda em pull request para a `develop` fora de draft e em push na `main`, sempre depois de `Testes unitários`, porque lê o `lcov` que ele gera. A análise do push alimenta a visão geral do projeto no SonarCloud, que mostra a cobertura total depois de cada merge de `develop` para `main`. A branch principal no SonarCloud é a `main`, e o plano gratuito só analisa a branch principal e os PRs, por isso push na `develop` não roda o Sonar. Pull request para a `main` também não roda: o PR de release só leva o código que já passou pelo Sonar no PR para a `develop`, e o job pulado conta como aprovado no check exigido da `main`. Em PR em draft, os três jobs são pulados.

Um job só bloqueia merge se o nome dele estiver entre os checks exigidos pela proteção da branch. Renomear um job sem atualizar a proteção deixa a PR presa esperando um check que ninguém reporta.

O CI verde de um push na `main` dispara o `deploy.yml`, que publica o commit na VPS. Ele fica fora deste diagrama e está no [documento 10](10-imagem-e-deploy.md).

---

## 6. Testes

A suíte é unitária (Jest, jsdom e Testing Library), com os testes ao lado do código em `src/` e os helpers em `tests/support/`. Estratégia, regra de volume, cobertura mínima e o que a suíte não cobre estão em [`07-testes-unitarios.md`](07-testes-unitarios.md).

---

## 7. Lacunas conhecidas

**Confirmar e marcar falta na agenda — resolvido ([LUX-166](https://gabhenkar.atlassian.net/browse/LUX-166)).** ✅
O levantamento de 05/08 registrava que `PATCH /appointments/{id}/confirm` existia no backend sem nenhum chamador no front, e que o `AppointmentDetailsDrawer` expunha apenas cancelar e check-in. **Fechado:** os dois hooks estão em `src/features/appointments/hooks/useAppointments.ts` (`/confirm` na linha 175, `/no-show` na 194) e o drawer consome ambos via `useConfirmAppointment` e `useMarkNoShow`. A dependência no backend ([LUX-162](https://gabhenkar.atlassian.net/browse/LUX-162)) também foi entregue.

**O que continua aberto no frontend:** nenhuma lacuna registrada.
