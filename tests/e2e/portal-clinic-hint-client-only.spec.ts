import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "@playwright/test";

const REPO_ROOT = join(__dirname, "..", "..");

const DECISION = "docs/arquitetura/08-fuso-da-clinica.md";

const SOURCE_ROOT = "src";

const PORTAL_ROOTS = ["src/app/(client)", "src/features/client-portal"];

const LABELING_HELPERS = ["formatWhenAtClinic", "formatFullDateAtClinic"];

const SERVER_RENDERED_DATA = [
  /\bprefetch[A-Za-z]*Query\b/,
  /\bdehydrate\b/,
  /\bHydrationBoundary\b/,
  /\binitialData\b/,
];

const CALL = new RegExp(`\\b(${LABELING_HELPERS.join("|")})\\s*\\(`);

const DECLARATION = new RegExp(`\\bfunction\\s+(${LABELING_HELPERS.join("|")})\\b`);

const WHY_SERVER_RENDER_FAILS = [
  "Dado servido já no primeiro render numa tela do portal que rotula o horário da clínica.",
  "",
  'O rótulo "(horário da clínica)" só sai quando o horário da clínica difere do horário',
  "do processo que renderiza. No servidor, esse processo é o runtime — UTC na maioria dos",
  "deploys —, não o dispositivo de quem lê. Renderizar isso no servidor imprime o rótulo",
  "com a comparação errada e depois o cliente re-renderiza com a certa: mismatch de",
  "hidratação silencioso, em texto, que nenhuma tela vermelha denuncia.",
  "",
  "Se o prefetch é mesmo necessário, o rótulo tem de sair do render do servidor antes",
  `(ex.: aplicá-lo em efeito/após a montagem). A decisão está em ${DECISION},`,
  'seção "O rótulo (horário da clínica)".',
].join("\n");

const WHY_CONTAINMENT_FAILS = [
  "O rótulo do horário da clínica passou a ser renderizado fora das árvores que o guarda",
  `acima varre (${PORTAL_ROOTS.join(", ")}).`,
  "",
  "A partir daqui o guarda ficaria verde sem cobrir nada: ele procura prefetch/hidratação",
  "só dentro do portal, e o ponto rotulado mora noutro lugar — onde ninguém verifica se",
  "chega ao HTML do servidor.",
  "",
  "Traga o ponto de volta para o portal, ou amplie PORTAL_ROOTS para cobrir onde ele foi",
  `parar — e reveja ${DECISION} antes, porque a premissa client-only muda de escopo junto.`,
].join("\n");

interface Occurrence {
  file: string;
  line: number;
  text: string;
}

function sourceFiles(root: string): string[] {
  return readdirSync(join(REPO_ROOT, root), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

function occurrences(root: string, matches: (line: string) => boolean): Occurrence[] {
  return sourceFiles(root).flatMap((file) =>
    readFileSync(file, "utf-8")
      .split("\n")
      .flatMap((text, index) =>
        matches(text)
          ? [{ file: relative(REPO_ROOT, file), line: index + 1, text: text.trim() }]
          : [],
      ),
  );
}

const insidePortal = ({ file }: Occurrence) =>
  PORTAL_ROOTS.some((root) => file.startsWith(`${root}/`));

const describeOccurrence = ({ file, line, text }: Occurrence) => `${file}:${line} → ${text}`;

test.describe("rótulo do horário da clínica fora do render do servidor", () => {
  test("nenhuma tela do portal serve dados de query pelo HTML do servidor", () => {
    const found = PORTAL_ROOTS.flatMap((root) =>
      occurrences(root, (line) => SERVER_RENDERED_DATA.some((pattern) => pattern.test(line))),
    );

    expect(found.map(describeOccurrence), WHY_SERVER_RENDER_FAILS).toEqual([]);
  });

  test("todo ponto que rotula o horário mora dentro das árvores varridas", () => {
    const callSites = occurrences(
      SOURCE_ROOT,
      (line) => CALL.test(line) && !DECLARATION.test(line),
    );

    expect(
      callSites.map(describeOccurrence),
      `nenhuma chamada a ${LABELING_HELPERS.join("/")} em ${SOURCE_ROOT}: a premissa perdeu o objeto. ` +
        "Renomeou os helpers? Atualize LABELING_HELPERS.",
    ).not.toEqual([]);
    expect(
      callSites.filter((occurrence) => !insidePortal(occurrence)).map(describeOccurrence),
      WHY_CONTAINMENT_FAILS,
    ).toEqual([]);
  });
});
