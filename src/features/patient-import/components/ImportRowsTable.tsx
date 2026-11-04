"use client";

import { Fragment, useId } from "react";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxBadge, LuxTable, LuxTd, LuxTh, LuxTr, type LuxBadgeVariant } from "@/shared/ui";
import {
  IMPORT_FIELD_LABELS,
  IMPORT_ROW_STATUS_LABELS,
  type ImportColumn,
  type ImportProblem,
  type ImportRow,
  type ImportRowStatus,
} from "../lib/clientImport";

const ROW_STATUS_VARIANTS: Record<ImportRowStatus, LuxBadgeVariant> = {
  valid: "success",
  duplicated: "warning",
  rejected: "danger",
  imported: "primary",
};

type ProblemKind = "error" | "warning";

interface RowProblem {
  id: string;
  kind: ProblemKind;
  problem: ImportProblem;
}

function rowProblems(baseId: string, row: ImportRow): RowProblem[] {
  return [
    ...row.errors.map((problem, index) => ({
      id: `${baseId}-${row.line}-error-${index}`,
      kind: "error" as const,
      problem,
    })),
    ...row.warnings.map((problem, index) => ({
      id: `${baseId}-${row.line}-warning-${index}`,
      kind: "warning" as const,
      problem,
    })),
  ];
}

function ValueCell({
  value,
  problems,
}: Readonly<{ value: string | undefined; problems: RowProblem[] }>) {
  const marked = problems.length > 0;
  const hasError = problems.some((item) => item.kind === "error");
  const Icon = hasError ? CircleAlert : TriangleAlert;

  return (
    <td
      aria-describedby={marked ? problems.map((item) => item.id).join(" ") : undefined}
      className={cn(
        "min-w-28 max-w-72 px-4 py-3 align-top whitespace-pre-wrap break-words",
        marked && hasError && "bg-danger-bg text-danger-fg",
        marked && !hasError && "bg-warning-bg text-warning-fg",
      )}
    >
      <span className="inline-flex items-start gap-1.5">
        {marked && <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
        <span>{value ?? ""}</span>
      </span>
    </td>
  );
}

function ProblemsBand({
  problems,
  colSpan,
}: Readonly<{ problems: RowProblem[]; colSpan: number }>) {
  return (
    <tr className="border-b border-neutral-100 last:border-0">
      <td colSpan={colSpan} className="bg-neutral-50 px-4 pt-1 pb-3">
        <ul className="space-y-1">
          {problems.map(({ id, kind, problem }) => {
            const Icon = kind === "error" ? CircleAlert : TriangleAlert;

            return (
              <li
                key={id}
                id={id}
                className={cn(
                  "flex items-start gap-1.5 text-body-sm",
                  kind === "error" ? "text-danger-fg" : "text-warning-fg",
                )}
              >
                <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  <span className="sr-only">{kind === "error" ? "Erro: " : "Aviso: "}</span>
                  {problem.message}
                </span>
              </li>
            );
          })}
        </ul>
      </td>
    </tr>
  );
}

interface ImportRowsTableProps {
  columns: ImportColumn[];
  rows: ImportRow[];
}

export function ImportRowsTable({ columns, rows }: Readonly<ImportRowsTableProps>) {
  const baseId = useId();

  return (
    <LuxTable label="Linhas da prévia da importação">
      <thead>
        <tr>
          <LuxTh>Linha</LuxTh>
          <LuxTh>Situação</LuxTh>
          {columns.map((column) => (
            <LuxTh key={column.index} className="align-bottom">
              <span className="block">{column.header}</span>
              <span className="block text-caption font-normal">
                {column.field ? IMPORT_FIELD_LABELS[column.field] : "Ignorada"}
              </span>
            </LuxTh>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const problems = rowProblems(baseId, row);

          return (
            <Fragment key={row.line}>
              <LuxTr className={cn(problems.length > 0 && "border-b-0")}>
                <LuxTd className="align-top lux-num text-neutral-600">{row.line}</LuxTd>
                <LuxTd className="align-top">
                  <LuxBadge variant={ROW_STATUS_VARIANTS[row.status]}>
                    {IMPORT_ROW_STATUS_LABELS[row.status]}
                  </LuxBadge>
                </LuxTd>
                {columns.map((column) => (
                  <ValueCell
                    key={column.index}
                    value={row.values[column.index]}
                    problems={problems.filter((item) => item.problem.column === column.index)}
                  />
                ))}
              </LuxTr>
              {problems.length > 0 && (
                <ProblemsBand problems={problems} colSpan={columns.length + 2} />
              )}
            </Fragment>
          );
        })}
      </tbody>
    </LuxTable>
  );
}
