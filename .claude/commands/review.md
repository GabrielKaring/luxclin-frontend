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

## Varredura única, não descoberta em camadas (OBRIGATÓRIO)

O modo de falha caro deste ritual **não** é o reviewer errar — é ele achar uma classe de problema por
passada. Na LUX-205 um checkpoint levou **quatro** passadas, e cada uma achou uma classe diferente
(ordem de middleware → forma do corpo de sucesso → comportamento sem prova → cobertura do que foi
escrito na passada anterior). Somadas, custaram mais de meia hora de espera para achados que uma
varredura completa teria devolvido de uma vez.

Portanto, o despacho **obriga** o reviewer a varrer **todas** as rotas tocadas contra **todos** os eixos
antes de escrever o veredito, e a reportar tudo junto. Reprovar por um achado sem ter varrido o resto é
falha de execução dele.

### 1. Você varre primeiro, e manda a varredura no despacho

Antes de despachar, percorra o seu próprio diff e monte a tabela. Ela vai no prompt. Isso muda o papel do
reviewer de **descobridor** para **auditor** — ele confirma ou contradiz, em vez de garimpar.

```
rota                          | sem auth | papel | id inexistente | corpo inválido | corpo de sucesso | cabeçalhos
POST /api/v1/exemplo          | caso X   | caso Y| —              | caso Z         | SEM PROVA        | n/a
```

Marque `SEM PROVA` sem dó: é a informação mais útil da tabela. Toda linha `SEM PROVA` precisa de uma
frase dizendo por que não dá para provar, ou vira caso antes de despachar.

### 2. O que o despacho sempre exige do reviewer

- **Confirmar ou contradizer a tabela**, linha a linha. Se ele achar um eixo que você marcou como coberto
  e não está, isso é achado.
- **Comportamento sem prova**: qualquer regra no dublê que continue verde se for apagada. Ele deve dizer
  quais, não se algumas.
- **Evidência vs. inferência**: cada afirmação do seu resumo foi verificada contra o sistema real ou
  inferida de leitura? Ele confere contra a fonte, nunca contra a sua descrição.
- **Completude antes do veredito**: ao reprovar, ele afirma explicitamente que varreu todas as rotas
  tocadas em todos os eixos, e que o que está no relatório é tudo o que ele encontrou — não o primeiro
  que encontrou.

## Notes

- The completion gate considers the latest **review + QA**. Any change via `/fix` resets both gates.
- Do not emit `STATUS: PRONTO` here — only `/done` declares the task done. When you yield to the human after a
  review, end the turn with `STATUS: EM_ANDAMENTO`.

$ARGUMENTS
