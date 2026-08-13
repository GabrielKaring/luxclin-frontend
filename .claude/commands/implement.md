---
description: Implements the task in small checkpoints (production code only), with a mandatory per-checkpoint /review + /qa (QA writes the tests) and a human-made commit.
argument-hint: "[short task description, if there is no approved plan yet]"
---

# /implement — checkpoint-driven execution with a review/QA lock

You are the **Main Agent**. You implement **production code only** — you do **not** write or run tests.
Test authoring and execution belong entirely to the **QA Agent** (`/qa`), per checkpoint.
Precondition: **an approved plan exists** (native plan mode).
If there is no approved plan, stop and ask the human to approve the plan before continuing.

## Idioma (OBRIGATÓRIO)

Escreva **TODA** a comunicação com o desenvolvedor em **português (pt-BR)** — resumos, perguntas, mensagens de
commit sugeridas. As instruções deste comando estão em inglês só por precisão; sua **saída é sempre pt-BR**.
As tags de status (`STATUS: PRONTO` / `STATUS: EM_ANDAMENTO`) são literais — não traduza.

## 0. Start/update the state

```bash
node .claude/scripts/dev-state.mjs init "<task title>"
```

This creates `.claude/state/dev-task.json` with `status=implementing` and gates `false`.

## 1. Break into checkpoints AND get them approved (HARD STOP)

Take the **approved plan** and split it into **small, cohesive checkpoints** — each one independently
deliverable, reviewable, and committable. Follow the project's conventions (`CLAUDE.md`, FSD, Design System
Luxclin — e as skills `luxclin-frontend`/`luxclin-design` quando acessíveis).

Then **present the numbered checkpoint list to the developer and STOP.** Show, for each checkpoint:

```
CP1 — <título curto>: <o que entrega, em 1 linha>
CP2 — <título curto>: <…>
CP3 — …
```

Do **not** touch any production code yet. End this turn with `STATUS: EM_ANDAMENTO` and wait.
This is a **hard barrier**: only begin the loop (section 2) **after** the developer approves the list
(or edits it — reorder / merge / split / drop CPs as they ask, then re-show and wait again). Nothing is
implemented until the developer says to start.

## 2. PER-CHECKPOINT loop

Work **one checkpoint at a time**. Never start CP `n+1` on your own — see the hard stop in step 6.

For the current checkpoint `n`:

1. **Reset the gates** so `review_pass`/`qa_pass` reflect only this checkpoint:
   ```bash
   node .claude/scripts/dev-state.mjs reset-gates
   ```
2. **Implement the production code** for **this checkpoint only** following the conventions. You write
   **code only**. **Do not write tests and do not run the suite** — that is QA's job. Do not pull work forward
   from later checkpoints.
3. **Mandatory checkpoint `/review`** (`checkpoint` mode — reviews the **uncommitted working tree**).
   - **PASS** → continue to step 4.
   - **FAIL** → run `/fix`, then re-run the checkpoint `/review`. Only continue on PASS.
4. **Mandatory checkpoint `/qa`** — the QA Agent **writes** this checkpoint's tests and **runs** the suite
   (+ typecheck + lint). O fechamento do checkpoint inclui a **suíte inteira**, não só os testes novos: é o
   que garante que este CP não quebrou os specs de outra feature enquanto a causa ainda está à mão.
   - **PASS** → continue to step 5.
   - **FAIL** → run `/fix` (you fix production code); this resets the gates → re-run `/review` → `/qa`.
5. **Suggest the commit — do NOT touch git.** With both gates green, show a **summary of the diff** for this
   checkpoint and **suggest a commit message**. Keep commits **small** (one checkpoint = one focused commit)
   and **never** add a `Co-Authored-By` / AI footer. **You never run `git add`, `git commit`, or any git write
   command.**
6. **HARD STOP — wait for the developer.** After suggesting the commit message, **STOP and yield the turn**
   (`STATUS: EM_ANDAMENTO`). Do **NOT** advance to the next checkpoint, do **NOT** start implementing anything
   else. The developer reviews the diff, commits manually, and then **explicitly tells you to continue**
   (e.g. "commitei, segue pro próximo CP"). Only on that explicit go-ahead do you:
   - Read the SHA with a read-only command (`git rev-parse HEAD`) if not provided, and record the checkpoint:
     ```bash
     node .claude/scripts/dev-state.mjs add-checkpoint <n> "<description>" "<commit-sha>"
     ```
   - Then, and only then, begin checkpoint `n+1` at step 1.

   If the developer asks for changes instead of approving, treat it as more work on **this** checkpoint:
   apply the fix via `/fix` (gates reset) → re-`/review` → re-`/qa` → suggest the commit again → stop again.

## 3. After all checkpoints

- Run the **FINAL `/review`** (whole diff `git diff develop...HEAD` + working tree).
- Run **`/qa`** in final mode: QA runs **all** tests (regression).
- Then `/done`.

## Completion contract (important)

The task can **only** be declared done by `/done`, which emits the sentinel `STATUS: PRONTO`
after `review_pass=true` AND `qa_pass=true`. **Never** declare "done"/`STATUS: PRONTO` outside `/done`.

**Mandatory status tag:** while the task is active, end **every** turn that yields to the human with a tag
on its own line. Suggesting a commit message, asking a question, or any mid-work stop → end with
`STATUS: EM_ANDAMENTO`. A turn with no tag is blocked by the hook.

$ARGUMENTS
