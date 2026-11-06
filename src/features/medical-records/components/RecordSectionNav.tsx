"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";

export interface RecordSection {
  value: string;
  label: string;
  count?: number;
}

interface RecordSectionNavProps {
  sections: readonly RecordSection[];
  active: string;
  onSelect: (value: string) => void;
}

function SectionLabel({ section }: Readonly<{ section: RecordSection }>) {
  return (
    <>
      {section.label}
      {section.count !== undefined && <span className="lux-num ml-1.5">{section.count}</span>}
    </>
  );
}

export function RecordSectionNav({ sections, active, onSelect }: Readonly<RecordSectionNavProps>) {
  return (
    <>
      <div className="md:hidden">
        <Select value={active} onValueChange={onSelect}>
          <SelectTrigger aria-label="Seção do prontuário">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectItem key={section.value} value={section.value}>
                <SectionLabel section={section} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <TabsList aria-label="Seções do prontuário" className="hidden md:flex">
        {sections.map((section) => (
          <TabsTrigger key={section.value} value={section.value}>
            <SectionLabel section={section} />
          </TabsTrigger>
        ))}
      </TabsList>
    </>
  );
}
