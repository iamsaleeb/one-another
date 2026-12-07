"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { CampDetailsInput } from "./definition";

// A camp's details on the wizard's Review step.
export function CampReviewSummary() {
  const { control } = useFormContext<{ details: CampDetailsInput }>();
  const agenda = useWatch({ control, name: "details.agenda" });

  return (
    <p className="text-sm">
      Agenda items:{" "}
      <span className="text-muted-foreground">{agenda?.length ?? 0}</span>
    </p>
  );
}
