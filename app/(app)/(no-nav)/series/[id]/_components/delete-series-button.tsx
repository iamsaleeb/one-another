"use client";

import { Trash2 } from "lucide-react";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { deleteSeriesAction } from "@/domains/series/actions/series";

export function DeleteSeriesButton({ seriesId }: { seriesId: string }) {
  return (
    <ConfirmActionButton
      icon={Trash2}
      label="Delete series"
      title="Delete this series?"
      description="Its sessions stay, as standalone events. People who saved the series stop hearing about sessions they haven't saved or registered for themselves. This can't be undone."
      destructive
      action={deleteSeriesAction.bind(null, seriesId)}
    />
  );
}
