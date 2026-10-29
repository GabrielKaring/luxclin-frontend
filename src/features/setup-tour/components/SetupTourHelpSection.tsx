"use client";

import { HelpCircle } from "lucide-react";
import { Button } from "@/shared/ui";
import { useSetupTourLauncher } from "./SetupTourProvider";

export function SetupTourHelpSection() {
  const { start } = useSetupTourLauncher();

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-h2">Ajuda</h2>
        <p className="text-body-sm text-neutral-600">
          O tour mostra as áreas que você acessa, na ordem em que a clínica é configurada.
        </p>
      </div>
      <Button type="button" variant="outline" onClick={start}>
        <HelpCircle />
        Refazer o tour
      </Button>
    </section>
  );
}
