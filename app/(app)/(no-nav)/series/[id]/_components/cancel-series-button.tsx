"use client";

import { CancelButton } from "@/components/cancel-button";
import { cancelSeriesAction } from "@/domains/series/actions/series";

export function CancelSeriesButton({ seriesId }: { seriesId: string }) {
  return (
    <CancelButton
      what="series"
      description="Its upcoming sessions will be cancelled, and everyone going or following will be told. Sessions that have started carry on."
      action={cancelSeriesAction.bind(null, seriesId)}
    />
  );
}
