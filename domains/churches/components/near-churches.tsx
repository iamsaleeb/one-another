"use client";

import { Church } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { nearbyChurchesAction } from "@/domains/locations/actions/nearby";
import { NearControls } from "@/domains/locations/components/near-controls";
import { NearError } from "@/domains/locations/components/near-error";
import { useNear } from "@/domains/locations/components/use-near";

interface NearChurchesProps<T extends { id: string }> {
  churches: T[];
  renderCard: (
    church: T,
    priority: boolean,
    distance: number
  ) => React.ReactNode;
}

// The Churches near the user, nearest first.
export function NearChurches<T extends { id: string }>({
  churches,
  renderCard,
}: NearChurchesProps<T>) {
  const { state, radius, setRadius, measureFrom, retry } =
    useNear(nearbyChurchesAction);
  const byId = new Map(churches.map((c) => [c.id, c]));
  const items =
    state.status === "ready"
      ? state.result.items.flatMap(({ id, distance }) => {
          const church = byId.get(id);
          return church ? [{ church, distance }] : [];
        })
      : [];

  return (
    <div className="flex flex-col gap-5">
      <NearControls
        state={state}
        radius={radius}
        onRadiusChange={setRadius}
        onMeasureFrom={measureFrom}
      />
      {state.status === "loading" && (
        <Skeleton className="h-26 w-full rounded-2xl" />
      )}
      {state.status === "error" && <NearError onRetry={retry} />}
      {state.status === "ready" && items.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Church />
            </EmptyMedia>
            <EmptyTitle>No churches within {radius} km</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {items.length > 0 && (
        <div className="flex flex-col gap-3">
          {items.map(({ church, distance }, index) =>
            renderCard(church, index === 0, distance)
          )}
        </div>
      )}
    </div>
  );
}
