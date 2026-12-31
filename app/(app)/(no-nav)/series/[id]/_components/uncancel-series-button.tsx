"use client";

import { RotateCcw } from "lucide-react";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { uncancelSeriesAction } from "@/domains/series/actions/series";

export function UncancelSeriesButton({ seriesId }: { seriesId: string }) {
  return (
    <ConfirmActionButton
      icon={RotateCcw}
      label="Restore series"
      title="Restore this series?"
      description="The sessions cancelled with it come back too, unless they were due to start by now. Everyone who was told it was cancelled is told it's back on."
      action={uncancelSeriesAction.bind(null, seriesId)}
    />
  );
}
