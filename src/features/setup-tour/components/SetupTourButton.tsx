"use client";

import { HelpCircle } from "lucide-react";
import { Button, type NavFeatures } from "@/shared/ui";
import { useSetupTour } from "../hooks/useSetupTour";
import { HELP_TARGET } from "../lib/steps";

interface SetupTourButtonProps {
  permissions?: readonly string[];
  features?: NavFeatures;
}

export function SetupTourButton({ permissions, features }: Readonly<SetupTourButtonProps>) {
  const { start } = useSetupTour(permissions, features);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-8 text-neutral-600"
      aria-label="Ajuda"
      data-tour={HELP_TARGET}
      onClick={start}
    >
      <HelpCircle />
    </Button>
  );
}
