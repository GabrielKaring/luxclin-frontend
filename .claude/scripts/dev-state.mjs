#!/usr/bin/env node
//
// dev-state.mjs — estado da tarefa em .claude/state/dev-task.json (gitignored).
// Lib (dev-gate/dev-finish importam) + CLI: {init|get|set|add-checkpoint|reset-gates|path}.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

function resolveRoot() {
  if (process.env.CLAUDE_PROJECT_DIR) return process.env.CLAUDE_PROJECT_DIR;
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return process.cwd();
  }
}

export const stateFile = join(resolveRoot(), ".claude", "state", "dev-task.json");

const nowIso = () => new Date().toISOString();

function defaultState() {
  return {
    id: "",
    title: "",
    status: "idle",
    review_pass: false,
    qa_pass: false,
    checkpoints: [],
    updated_at: "",
  };
}

export function readState() {
  if (!existsSync(stateFile)) return defaultState();
  return JSON.parse(readFileSync(stateFile, "utf8"));
}

function writeState(data) {
  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, JSON.stringify(data, null, 2) + "\n");
}

// bool -> "true"/"false"; ausente -> "".
export function getField(field) {
  if (!existsSync(stateFile)) return "";
  const data = readState();
  if (!(field in data)) return "";
  const val = data[field];
  if (typeof val === "boolean") return val ? "true" : "false";
  if (val === null || val === undefined) return "";
  return typeof val === "string" ? val : JSON.stringify(val);
}

// "true"/"false" viram boolean; atualiza updated_at.
export function setField(field, raw) {
  const data = readState();
  data[field] = raw === "true" ? true : raw === "false" ? false : raw;
  data.updated_at = nowIso();
  writeState(data);
}

export function initTask(title = "") {
  writeState({
    id: randomUUID(),
    title,
    status: "implementing",
    review_pass: false,
    qa_pass: false,
    checkpoints: [],
    updated_at: nowIso(),
  });
}

export function addCheckpoint(n, desc, commit = "") {
  const data = readState();
  data.checkpoints ??= [];
  data.checkpoints.push({ n: Number(n), desc, commit });
  data.updated_at = nowIso();
  writeState(data);
}

export function resetGates() {
  const data = readState();
  data.review_pass = false;
  data.qa_pass = false;
  data.updated_at = nowIso();
  writeState(data);
}

function runCli(argv) {
  const [sub, ...args] = argv;
  switch (sub) {
    case "init":
      initTask(args[0] ?? "");
      break;
    case "get":
      if (!args[0]) throw new Error("campo obrigatório");
      process.stdout.write(getField(args[0]) + "\n");
      break;
    case "set":
      if (!args[0] || args[1] === undefined) throw new Error("campo e valor obrigatórios");
      setField(args[0], args[1]);
      break;
    case "add-checkpoint":
      if (!args[0] || !args[1]) throw new Error("n e desc obrigatórios");
      addCheckpoint(args[0], args[1], args[2] ?? "");
      break;
    case "reset-gates":
      resetGates();
      break;
    case "path":
      process.stdout.write(stateFile + "\n");
      break;
    default:
      process.stderr.write(
        "uso: dev-state.mjs {init|get|set|add-checkpoint|reset-gates|path} [args]\n"
      );
      process.exit(64);
  }
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;
if (isMain) {
  try {
    runCli(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`erro: ${err.message}\n`);
    process.exit(1);
  }
}
