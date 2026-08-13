---
description: Dispatches the qa-tester subagent — WRITES the tests (spec-driven rigor) and runs the suite (+ typecheck + lint). Precondition review_pass=true. Records qa_pass. Does not write production code.
argument-hint: "[checkpoint <n> | final]  (default: checkpoint)"
---

# /qa — mandatory QA (QA Agent)

Dispatches the **`qa-tester`** subagent. QA **writes the tests** (never production code) and **runs** the suite
(+ typecheck + lint). Test authoring is entirely QA's job; the Main Agent writes no tests.

## Idioma (OBRIGATÓRIO)

Sua comunicação com o desenvolvedor é sempre em **pt-BR**. As tags de status são literais.

## Precondition

`review_pass` must be `true`. Check:

```bash
node .claude/scripts/dev-state.mjs get review_pass
```

If it is not `true`, **stop** and instruct running `/review` before `/qa`.

## Modes

- **`checkpoint`** (default) — QA writes this checkpoint's tests, itera **só neles**, e fecha com a **suíte
  inteira** antes do commit. A suíte inteira no fechamento é o que dá atribuição: verde aqui significa que
  este CP não quebrou os specs de outra feature, então quebra futura pertence a um CP posterior. Custa ~2,5
  min (14s de build + ~2,3 min).
- **`final`** — QA runs **all** tests (regression) before `/done`.

## Steps

1. **Dispatch the `qa-tester` subagent** (Agent tool, `subagent_type: qa-tester`), passing in the prompt:
   - The mode, what changed (summary + touched files), and the behaviors to cover. QA **writes** the missing
     tests (happy/failure/weird, expectations derived from the spec — not the implementation) e roda em duas
     fases: **fase 1**, só os arquivos que ele escreveu, enquanto itera — não é veredito e não autoriza
     `qa_pass`; **fase 2**, a suíte inteira (`npm run test:e2e:prod` **+** `npm run typecheck` **+**
     `npm run lint`) **uma vez só**, no fechamento. Registra `qa_pass` via `dev-state.mjs`.
   - **Passe no prompt a contagem de casos do checkpoint anterior** (o `qa-tester` reporta a dele no veredito).
     Suíte encolhendo é spec que deixou de ser coletado — "todos passaram" não mostra isso. A contagem vive no
     estado, sem campo novo no script:

     ```bash
     node .claude/scripts/dev-state.mjs get suite_cases   # antes de despachar
     node .claude/scripts/dev-state.mjs set suite_cases 759   # depois do PASS
     ```
   - O Playwright já está configurado (LUX-97): o E2E é **obrigatório** no gate — o `webServer` sobe o stub e o
     Next (dev na fase 1, build de produção na fase 2). Não há mais o fallback "só typecheck+lint".
2. **Act on the verdict:**
   - **PASS** → checkpoint mode: proceed to suggest the commit (step 5 of `/implement`); final mode: proceed to `/done`.
   - **FAIL** (a test fails, exposing a real bug) → run **`/fix`** (you fix the **code** only). This resets the
     gates → re-run `/review` → `/qa`.

## Completion contract

Do not emit `STATUS: PRONTO` here — only `/done`, after `review_pass=true` AND `qa_pass=true`.
When you yield to the human after QA, end the turn with `STATUS: EM_ANDAMENTO`.

$ARGUMENTS
