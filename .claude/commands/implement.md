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
   from later checkpoints. Antes de escrever, cumpra a **disciplina de evidência** da seção abaixo.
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

## Disciplina de evidência (por checkpoint)

Escrita a partir dos erros reais da LUX-205, em que **quatro de quatro** checkpoints reprovaram no primeiro
review. Em todos, o defeito estava na dimensão que ninguém tinha olhado — nunca na que estava sendo testada.

**1. Sonde antes de escrever, e guarde o que a sondagem disse.** Nunca derive comportamento de leitura de
código, de memória ou de analogia com outra rota. Faça a requisição contra o sistema real, registre a
resposta e escreva a partir dela. Quando o checkpoint terminar, o transcript da sondagem vai junto do
resumo — é o que permite ao review conferir a sua leitura contra a evidência em vez de redescobrir tudo.

**2. Percorra os eixos, não os que lembrar.** Para cada rota tocada, confira explicitamente os seis:

   | eixo | pergunta |
   |---|---|
   | sem autenticação | responde 401 antes de qualquer outra coisa? |
   | papel sem permissão | 403 — ou o vínculo resolve antes e vira 404? |
   | id que não existe | 404, e em que ponto da cadeia? |
   | corpo inválido | quais chaves de `details`, e todas de uma vez ou a primeira? |
   | corpo de sucesso | quais chaves de topo, e tem envelope? |
   | cabeçalhos | tipo do conteúdo, anexo, nome de arquivo |

   Os eixos que escaparam na LUX-205 foram sempre os três últimos.

**3. Nada entra num dublê sem um teste que o prove.** Se você não consegue escrever o caso que reprova
quando aquele comportamento é removido, não escreva o comportamento: registre a lacuna. Vale para os dois
lados — recusar uma regra por falta de prova e adicionar outra sem prova, no mesmo checkpoint, é o erro que
o review pegou duas vezes.

**4. Quebre para provar.** Toda regra nova entra com a demonstração de que o teste reprova quando ela é
neutralizada. Um caso que continua verde com a regra quebrada não é um teste, é decoração — foi assim que
uma regra de comprimento de senha passou despercebida atrás de um payload que falhava por outros motivos.

**5. Varra você mesmo antes de despachar o review.** Monte a tabela de rotas × eixos do seu próprio diff e
mande no despacho, com as linhas `SEM PROVA` marcadas. Cada passada de review custa dezenas de minutos de
espera; o que a torna cara não é o reviewer estar errado, é ele descobrir uma classe de problema por vez.
Varrendo antes, você transforma round-trip em iteração local.

**6. Concordância entre dois artefatos seus não é evidência.** Dublê e teste podem estar errados juntos, e
estiveram: o arquivo de exportação LGPD saía com o envelope de transporte dentro, e o spec afirmava
exatamente a forma errada. Só o sistema real arbitra.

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
