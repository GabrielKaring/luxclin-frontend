---
description: Dispatches the code-reviewer subagent (bugs/scope/architecture). Checkpoint mode (during /implement) or final mode (whole diff). Records review_pass. Does not implement.
argument-hint: "[checkpoint <n> | final]  (default: final)"
---

# /review — mandatory review (Reviewer Agent)

Dispatches the **`code-reviewer`** subagent (read-only — fixes nothing). **You (Main Agent) do not review or
fix here** — you only prepare the context, dispatch the reviewer, and act on the verdict.

## Idioma (OBRIGATÓRIO)

Sua comunicação com o desenvolvedor é sempre em **pt-BR**. As tags de status são literais.

## Modes

- **`checkpoint <n>`** — review focused on this checkpoint. The commit happens **after** the review, so the
  reviewer looks at the **uncommitted working tree**. Use `git status`/`git diff` of the working tree.
- **`final`** (default) — comprehensive review of the whole feature diff against the base branch:
  `git diff develop...HEAD` **+** working tree.

## Steps

1. **Get the refs** for the diff per the mode:
   ```bash
   BASE_SHA=$(git merge-base develop HEAD)   # final mode
   HEAD_SHA=$(git rev-parse HEAD)
   ```
   (In checkpoint mode, there is no new commit yet — point the reviewer at the working tree.)
2. **Dispatch the `code-reviewer` subagent** (Agent tool, `subagent_type: code-reviewer`), passing in the prompt:
   - **Mode:** `checkpoint` (working tree) or `final` (`develop...HEAD` + working tree).
   - **Base/Head** (refs) and the instruction to include the working tree.
   - **Description/requirements:** what the checkpoint/task should do.
   The reviewer reads `CLAUDE.md`, evaluates, and records `review_pass` via `dev-state.mjs`.
3. **Act on the verdict** (verify technically, don't agree for the sake of it):
   - **PASS** → proceed to `/qa`.
   - **FAIL** → run **`/fix`**; then re-run `/review` → `/qa`.

## Notes

- The completion gate considers the latest **review + QA**. Any change via `/fix` resets both gates.
- Do not emit `STATUS: PRONTO` here — only `/done` declares the task done. When you yield to the human after a
  review, end the turn with `STATUS: EM_ANDAMENTO`.

$ARGUMENTS
