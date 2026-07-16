#!/usr/bin/env node
//
// dev-finish.mjs — porta de saída do /done. Bloqueia (exit 1) se algum gate não for true;
// senão marca status=done e sai 0.

import { getField, setField } from "./dev-state.mjs";

const reviewPass = getField("review_pass");
const qaPass = getField("qa_pass");
const status = getField("status");

if (status === "" || status === "idle") {
  process.stderr.write(
    "BLOQUEADO: não há tarefa de desenvolvimento ativa. Rode /implement primeiro.\n"
  );
  process.exit(1);
}

const missing = [
  reviewPass === "true" ? "" : "review_pass",
  qaPass === "true" ? "" : "qa_pass",
]
  .filter(Boolean)
  .join(" ");

if (missing) {
  process.stderr.write(
    `BLOQUEADO: a tarefa não pode ser concluída — gates pendentes: ${missing}\n` +
      "Volte para /review (review_pass) e/ou /qa (qa_pass) antes de /done.\n"
  );
  process.exit(1);
}

setField("status", "done");
process.stdout.write("LIBERADO: review_pass=true e qa_pass=true. status=done.\n");
process.exit(0);
