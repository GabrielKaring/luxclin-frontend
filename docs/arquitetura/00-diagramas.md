# Diagramas de Arquitetura — Frontend

> **Destino:** `luxclin-frontend/docs/arquitetura/00-diagramas.md`
>
> Complementa em diagrama o que os arquivos `01-fsd.md` a `07-testes-e2e.md` descrevem em prosa. As views que cruzam os dois repositórios — contexto e container C4, modelo de dados, fluxos de negócio ponta a ponta, ciclo de vida do agendamento — vivem no **backend**, em `docs/arquitetura/00-diagramas.md` e `docs/architecture/`, para não duplicar e divergir.
>
> Reflete o estado da `develop` em 2026-08-05.

---

## 1. Camadas — Feature-Sliced Design

```mermaid
graph TB
    subgraph L1["app/ — camada superior"]
        priv["(private)/<br/>dashboard · appointments<br/>patients · patients/[id]<br/>patients/[id]/records<br/>professionals · procedures<br/>rooms · equipment<br/>financial · settings"]
        pub["(public)/<br/>landing · login<br/>register · set-password"]
        cli["(client)/<br/>portal · portal/privacy"]
        apiroutes["api/<br/>proxy/[...path]<br/>auth/refresh-token"]
    end

    subgraph L2["features/ — um slice por domínio (❌ sem import cross-feature)"]
        f["appointments · auth · patients<br/>professionals · procedures · rooms<br/>equipment · financial · dashboard<br/>medical-records · clinic-settings<br/>client-privacy · users · landing"]
        fint["estrutura de cada slice:<br/>components/ · hooks/ (TanStack Query)<br/>schemas/ (Zod) · actions/ · lib/"]
        f --- fint
    end

    subgraph L3["shared/ — camada inferior (❌ nunca importa features ou app)"]
        sapi["api/<br/>client.ts (api()) · server.ts<br/>parseApiError · parseFieldErrors · lookups"]
        sui["ui/<br/>primitives (shadcn) · components · layout"]
        slib["lib/ (session, cn)"]
        sstore["stores/ (Zustand)"]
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
    class sapi,sui,slib,sstore,sprov,stypes bot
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
    A(["push ou PR em main/develop<br/>concurrency: cancela runs anteriores<br/>da mesma ref"]) --> B["Job: Lint + Typecheck<br/>Node 22 · npm ci<br/>npm run lint<br/>npm run typecheck"]
    A --> C["Job: Build<br/>configuração de produção"]
    A --> D["Job: Build (E2E)<br/>NEXT_PUBLIC_API_URL → stub :8788"]

    D --> D1["Upload de .next<br/>include-hidden-files<br/>sem .next/cache"]
    D1 --> E["Job: E2E — matrix shard 1..3<br/>fail-fast: false<br/>Playwright sobe o stub + next start"]
    E --> F["Job: e2e-gate<br/>nome público 'E2E (Playwright)'<br/>agrega os shards"]

    A --> G{"Evento é<br/>pull_request?"}
    G -->|Sim| H["Job: SonarCloud<br/>fetch-depth: 0"]

    F --> I(["CI concluída"])
    B --> I
    C --> I

    J["O E2E não precisa de backend:<br/>o webServer do Playwright sobe<br/>o stub HTTP em tests/e2e/stub/"] -.- E

    classDef gate fill:#ede9fe,stroke:#7c3aed,color:#2e1065
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#14532d
    class B,E,F gate
    class I ok
```

A proteção da `develop` exige o contexto **`E2E (Playwright)`**. É por isso que existe o job agregador `e2e-gate` com esse nome exato: com a matrix, cada shard reporta um contexto próprio (`E2E shard 1/3`…), e sem o agregador a PR ficaria presa esperando um check que ninguém reporta — travada e sem gate ao mesmo tempo.

---

## 6. Cobertura de E2E por tela

| Área | Spec Playwright |
|---|---|
| Autenticação e primeiro acesso | `auth.spec`, `set-password.spec` |
| Landing | `landing.spec` |
| Dashboard | `dashboard.spec` |
| Agenda | `appointments.spec`, `appointment-edit.spec`, `appointment-edit-gating.spec` |
| Pacientes | `patients.spec`, `patient-record-access.spec` |
| Prontuário | `medical-records.spec`, `medical-record-photos.spec`, `medical-record-timeline.spec`, `medical-record-timeline-pagination.spec`, `medical-record-compare.spec`, `medical-record-entry-points.spec`, `medical-records-product-suggestions.spec` |
| Recursos físicos | `rooms.spec`, `equipment.spec`, `procedures.spec` |
| Configurações da clínica | `settings.spec` |
| LGPD / portal | `privacy.spec` |
| **Financeiro** | **nenhum** |
| **Profissionais / equipe** | **nenhum** |
| **Agendamento pelo portal do cliente** | **nenhum** |

As três áreas sem spec têm página no front e endpoint testado no backend, mas as histórias de frontend seguem pendentes: financeiro em [LUX-92](https://gabhenkar.atlassian.net/browse/LUX-92), [LUX-93](https://gabhenkar.atlassian.net/browse/LUX-93) e [LUX-192](https://gabhenkar.atlassian.net/browse/LUX-192), gestão de profissionais em [LUX-152](https://gabhenkar.atlassian.net/browse/LUX-152), portal do cliente em [LUX-94](https://gabhenkar.atlassian.net/browse/LUX-94).

---

## 7. Lacuna conhecida na agenda

`PATCH /appointments/{id}/confirm` existe no backend desde a [LUX-160](https://gabhenkar.atlassian.net/browse/LUX-160) e tem teste Pest, mas **não há chamada a `/confirm` em nenhum hook ou componente**. O `AppointmentDetailsDrawer` expõe apenas cancelar (com motivo obrigatório) e check-in. Os botões de confirmar e marcar falta são a [LUX-166](https://gabhenkar.atlassian.net/browse/LUX-166), pendente, que depende também da [LUX-162](https://gabhenkar.atlassian.net/browse/LUX-162) no backend.
