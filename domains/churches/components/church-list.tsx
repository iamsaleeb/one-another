"use client";

import { useState } from "react";
import { Church } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ChipToggle, FilterBar } from "@/components/filter-bar";
import { nearbyChurchesAction } from "@/domains/locations/actions/nearby";
import {
  LocationFilter,
  NearPick,
} from "@/domains/locations/components/location-filter";
import { NearError } from "@/domains/locations/components/near-error";
import { useNear } from "@/domains/locations/components/use-near";
import { ChurchCard } from "./church-card";
import { FollowButton } from "./follow-button";

interface ChurchListItem {
  id: string;
  name: string;
  photoUrl: string | null;
  address: { suburb: string | null; city: string } | null;
}

interface ChurchListProps {
  churches: ChurchListItem[];
  followedIds: string[];
  isAuthenticated: boolean;
}

// Every Church, nearest first within reach of the user by default, or by
// name anywhere.
export function ChurchList({
  churches,
  followedIds,
  isAuthenticated,
}: ChurchListProps) {
  const { state, reach, setReach, measureFrom, retry } =
    useNear(nearbyChurchesAction);
  const [choosing, setChoosing] = useState(false);
  const [following, setFollowing] = useState(false);
  const followed = new Set(followedIds);
  const shown = (id: string) => !following || followed.has(id);

  const byId = new Map(churches.map((c) => [c.id, c]));
  const items =
    state.status === "ready"
      ? state.result.items.flatMap(({ id, distance }) => {
          const church = byId.get(id);
          return church && shown(id) ? [{ church, distance }] : [];
        })
      : state.status === "anywhere"
        ? churches
            .filter((c) => shown(c.id))
            .map((church) => ({ church, distance: undefined }))
        : [];

  return (
    <div className="flex flex-col gap-5">
      <FilterBar>
        <LocationFilter
          state={state}
          reach={reach}
          onReachChange={setReach}
          onMeasureFrom={measureFrom}
          open={choosing}
          onOpenChange={setChoosing}
        />
        {isAuthenticated && (
          <ChipToggle pressed={following} onPressedChange={setFollowing}>
            Following
          </ChipToggle>
        )}
      </FilterBar>

      {state.status === "loading" && (
        <Skeleton className="h-26 w-full rounded-2xl" />
      )}
      {state.status === "error" && <NearError onRetry={retry} />}
      {state.status === "pick" && (
        <NearPick
          what="churches"
          onChoose={() => setChoosing(true)}
          onAnywhere={() => setReach("anywhere")}
        />
      )}
      {(state.status === "ready" || state.status === "anywhere") &&
        items.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Church />
              </EmptyMedia>
              <EmptyTitle>
                {following
                  ? state.status === "ready"
                    ? `You're not following any churches within ${reach} km`
                    : "You're not following any churches yet"
                  : state.status === "ready"
                    ? `No churches within ${reach} km`
                    : "No churches yet"}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      {items.length > 0 && (
        <div className="flex flex-col gap-3">
          {items.map(({ church, distance }, index) => (
            <ChurchCard
              key={church.id}
              church={church}
              priority={index === 0}
              distance={distance}
              followButton={
                <FollowButton
                  size="sm"
                  churchId={church.id}
                  isFollowing={followed.has(church.id)}
                  isAuthenticated={isAuthenticated}
                  loginUrl={`/login?callbackUrl=/churches&intent=follow&label=${encodeURIComponent(church.name)}`}
                />
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
