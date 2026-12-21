"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { churchesToMeasureFromAction } from "../actions/nearby";
import { RADIUS_OPTIONS, type Radius } from "../config";
import type { NamedChurch } from "../lib/near";
import type { NearState } from "./use-near";

const MY_LOCATION = "me";

interface NearControlsProps {
  state: NearState<unknown>;
  radius: Radius;
  onRadiusChange: (radius: Radius) => void;
  // Null is the user's own location.
  onMeasureFrom: (churchId: string | null) => void;
}

// Where "Near me" measures from, and how far it looks.
export function NearControls({
  state,
  radius,
  onRadiusChange,
  onMeasureFrom,
}: NearControlsProps) {
  const [changing, setChanging] = useState(false);
  const picking = changing || state.status === "pick";
  const church = state.status === "ready" ? state.church : null;

  return (
    <div className="flex flex-col gap-3">
      {picking ? (
        <ChurchSelect
          mustPick={state.status === "pick"}
          onPick={(id) => {
            setChanging(false);
            onMeasureFrom(id);
          }}
        />
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">
            {state.status === "loading"
              ? "Finding what's near you"
              : church
                ? `Near ${church.name}`
                : "Near you"}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setChanging(true)}
          >
            Change
          </Button>
        </div>
      )}

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label="Distance"
        value={String(radius)}
        onValueChange={(value) => {
          const next = RADIUS_OPTIONS.find((r) => String(r) === value);
          if (next) onRadiusChange(next);
        }}
      >
        {RADIUS_OPTIONS.map((r) => (
          <ToggleGroupItem key={r} value={String(r)}>
            {r} km
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

function ChurchSelect({
  mustPick,
  onPick,
}: {
  mustPick: boolean;
  onPick: (churchId: string | null) => void;
}) {
  const [churches, setChurches] = useState<NamedChurch[]>([]);

  useEffect(() => {
    let gone = false;
    churchesToMeasureFromAction()
      .then((found) => {
        if (!gone) setChurches(found);
      })
      // "My location" is still on offer.
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-2">
      {mustPick && (
        <p className="text-muted-foreground text-sm">
          We couldn&apos;t find your location. Choose a church to look near.
        </p>
      )}
      <Select onValueChange={(v) => onPick(v === MY_LOCATION ? null : v)}>
        <SelectTrigger aria-label="Look near" className="w-full">
          <SelectValue placeholder="Look near..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={MY_LOCATION}>My location</SelectItem>
          {churches.map((church) => (
            <SelectItem key={church.id} value={church.id}>
              {church.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
