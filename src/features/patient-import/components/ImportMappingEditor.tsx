"use client";

import { Label, NativeSelect } from "@/shared/ui";
import {
  columnHeader,
  IMPORT_FIELD_LABELS,
  type ImportColumn,
  type ImportField,
  type ImportGender,
} from "../lib/clientImport";
import { IMPORT_FIELDS, IMPORT_GENDER_LABELS, type ColumnAssignment } from "../lib/importMapping";

const GENDERS = Object.keys(IMPORT_GENDER_LABELS) as ImportGender[];

interface ImportMappingEditorProps {
  columns: readonly ImportColumn[];
  assignment: ColumnAssignment;
  defaultGender: ImportGender | null;
  disabled: boolean;
  onAssign: (position: number, field: ImportField | null) => void;
  onDefaultGenderChange: (gender: ImportGender | null) => void;
}

export function ImportMappingEditor({
  columns,
  assignment,
  defaultGender,
  disabled,
  onAssign,
  onDefaultGenderChange,
}: Readonly<ImportMappingEditorProps>) {
  return (
    <div className="space-y-4">
      <fieldset className="space-y-3">
        <legend className="text-body-sm font-semibold text-neutral-900">
          Associação das colunas
        </legend>
        <p className="text-body-sm text-neutral-600">
          Escolha o campo de cada coluna da planilha. Nome completo, CPF, Data de nascimento e
          Telefone são obrigatórios.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {columns.map((column, position) => {
            const id = `import-column-${column.index}`;
            const header = columnHeader(column);

            return (
              <div key={column.index} className="min-w-0 space-y-1">
                <Label htmlFor={id} title={header} className="block truncate">
                  {header}
                </Label>
                <NativeSelect
                  id={id}
                  value={assignment[position] ?? ""}
                  disabled={disabled}
                  onChange={(event) =>
                    onAssign(position, (event.target.value || null) as ImportField | null)
                  }
                >
                  <option value="">Ignorar coluna</option>
                  {IMPORT_FIELDS.map((field) => (
                    <option key={field} value={field}>
                      {IMPORT_FIELD_LABELS[field]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1 sm:max-w-xs">
        <Label htmlFor="import-default-gender">Gênero padrão</Label>
        <NativeSelect
          id="import-default-gender"
          aria-describedby="import-default-gender-help"
          value={defaultGender ?? ""}
          disabled={disabled}
          onChange={(event) =>
            onDefaultGenderChange((event.target.value || null) as ImportGender | null)
          }
        >
          <option value="">Nenhum</option>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {IMPORT_GENDER_LABELS[gender]}
            </option>
          ))}
        </NativeSelect>
        <p id="import-default-gender-help" className="text-caption">
          Vale para as linhas sem gênero. Com Nenhum, essas linhas são recusadas.
        </p>
      </div>
    </div>
  );
}
