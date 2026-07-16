#!/usr/bin/env node
//
// dev-gate.mjs — Stop hook. Enquanto há tarefa ativa, o turno só pode terminar com uma tag:
//   "STATUS: PRONTO" (exige os dois gates; só via /done) ou "STATUS: EM_ANDAMENTO" (qualquer outra parada).
// Sem tag -> bloqueia. Payload do hook vem por stdin. exit 0 libera; exit 2 bloqueia (msg no stderr).

import { existsSync, readFileSync } from "node:fs";
import { getField, setField } from "./dev-state.mjs";

const DONE_SENTINEL = "STATUS: PRONTO";
const WIP_SENTINEL = "STATUS: EM_ANDAMENTO";

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

let payload = {};
try {
  payload = JSON.parse(readStdin() || "{}");
} catch {
  payload = {};
}

// Anti-loop: no re-stop disparado pelo próprio hook, libera.
if (payload.stop_hook_active === true || payload.stop_hook_active === "true") {
  process.exit(0);
}

const status = getField("status");

// Sem tarefa ativa -> não interfere em conversa normal.
if (status === "" || status === "idle" || status === "done") {
  process.exit(0);
}

function lastAssistantText(path) {
  if (!path || !existsSync(path)) return "";
  let last = "";
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (obj?.type !== "assistant") continue;
    const content = obj?.message?.content ?? "";
    let text = "";
    if (typeof content === "string") {
      text = content;
    } else if (Array.isArray(content)) {
      text = content
        .filter((b) => b && typeof b === "object" && b.type === "text")
        .map((b) => b.text ?? "")
        .join("");
    }
    if (text.trim()) last = text;
  }
  return last;
}

const assistantText = lastAssistantText(payload.transcript_path);

// Caminho 1: declarou PRONTO -> exige os dois gates.
if (assistantText.includes(DONE_SENTINEL)) {
  const reviewPass = getField("review_pass");
  const qaPass = getField("qa_pass");

  if (reviewPass === "true" && qaPass === "true") {
    setField("status", "done");
    process.exit(0);
  }

  const missing = [
    reviewPass === "true" ? "" : "review_pass",
    qaPass === "true" ? "" : "qa_pass",
  ]
    .filter(Boolean)
    .join(" ");

  process.stderr.write(
    `BLOQUEADO: você emitiu "${DONE_SENTINEL}" mas a tarefa ainda não passou pelos gates obrigatórios.
Gates pendentes: ${missing}

Não é possível declarar a tarefa pronta. Próximos passos:
  - review_pass pendente  -> rode /review (review final do diff inteiro)
  - qa_pass pendente      -> rode /qa (suíte completa + casos de erro)
Só rode /done quando ambos forem true. Não declare "pronto" fora desse fluxo.
`
  );
  process.exit(2);
}

// Caminho 2: declarou EM_ANDAMENTO -> parada normal no meio do trabalho.
if (assistantText.includes(WIP_SENTINEL)) {
  process.exit(0);
}

// Caminho 3: tarefa ativa SEM nenhuma tag de status -> bloqueia.
process.stderr.write(
  `BLOQUEADO: há uma tarefa de desenvolvimento ativa e sua mensagem não terminou com uma tag de status.
Toda mensagem que encerra o turno deve terminar com exatamente uma das tags:
  - "${WIP_SENTINEL}"  -> se ainda está trabalhando ou aguardando o humano (perguntas, aprovação de commit, etc.)
  - "${DONE_SENTINEL}"        -> SOMENTE via /done, após review_pass=true E qa_pass=true

Se a tarefa não acabou, encerre com "${WIP_SENTINEL}". Não declare a tarefa pronta fora do /done.
`
);
process.exit(2);
