"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { CarolsDetailsInput } from "./definition";

// A carols Event's details on the wizard's Review step.
export function CarolsReviewSummary() {
  const { control } = useFormContext<{ details: CarolsDetailsInput }>();
  const route = useWatch({ control, name: "details.route" });
  const bring = useWatch({ control, name: "details.bring" });

  return (
    <div className="flex flex-col gap-1 text-sm">
      <p>
        Route stops:{" "}
        <span className="text-muted-foreground">{route?.length ?? 0}</span>
      </p>
      {bring?.trim() && (
        <p>
          What to bring:{" "}
          <span className="text-muted-foreground">{bring.trim()}</span>
        </p>
      )}
    </div>
  );
}
