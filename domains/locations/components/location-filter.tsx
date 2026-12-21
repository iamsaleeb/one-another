"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ChipButton, chipClassName } from "@/components/filter-bar";
import { churchesToMeasureFromAction } from "../actions/nearby";
import { RADIUS_OPTIONS } from "../config";
import type { NamedChurch } from "../lib/near";
import { rememberedChurchId, type NearState, type Reach } from "./use-near";

const MY_LOCATION = "me";

const legendClassName =
  "text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase";

export function reachLabel(state: NearState<unknown>, reach: Reach): string {
  if (state.status === "anywhere") return "Anywhere";
  if (state.status === "pick") return "Choose where";
  const church = state.status === "ready" ? state.church : null;
  // The distance first, so a long Church name can't hide it.
  return church ? `${reach} km · ${church.name}` : `Near you · ${reach} km`;
}

interface LocationFilterProps {
  state: NearState<unknown>;
  reach: Reach;
  onReachChange: (reach: Reach) => void;
  // Null is the user's own location.
  onMeasureFrom: (churchId: string | null) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The location chip, and the sheet it opens: where to measure from, and how
// far to look.
export function LocationFilter({
  state,
  reach,
  onReachChange,
  onMeasureFrom,
  open,
  onOpenChange,
}: LocationFilterProps) {
  const church = state.status === "ready" ? state.church : null;

  return (
    <>
      <ChipButton
        active={state.status !== "anywhere" && state.status !== "pick"}
        aria-label={`Location: ${reachLabel(state, reach)}`}
        className="max-w-60"
        onClick={() => onOpenChange(true)}
      >
        <MapPin />
        <span className="truncate">{reachLabel(state, reach)}</span>
      </ChipButton>

      <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
        <DrawerContent aria-describedby={undefined}>
          <DrawerHeader>
            <DrawerTitle>Where to look</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="gap-5">
            <FieldSet className="gap-0">
              <FieldLegend variant="label" className={legendClassName}>
                Near
              </FieldLegend>
              <ChurchSelect
                // Only drawn on the device, once the sheet is open.
                // Nothing chosen yet when asking, so My location can be.
                value={
                  state.status === "pick"
                    ? ""
                    : (church?.id ?? rememberedChurchId() ?? MY_LOCATION)
                }
                onPick={onMeasureFrom}
              />
            </FieldSet>
            <FieldSet className="gap-0">
              <FieldLegend variant="label" className={legendClassName}>
                Distance
              </FieldLegend>
              <ToggleGroup
                type="single"
                spacing={2}
                aria-label="Distance"
                className="flex-wrap"
                value={String(reach)}
                onValueChange={(value) => {
                  const next =
                    value === "anywhere"
                      ? value
                      : RADIUS_OPTIONS.find((r) => String(r) === value);
                  if (next) onReachChange(next);
                }}
              >
                {RADIUS_OPTIONS.map((r) => (
                  <ToggleGroupItem
                    key={r}
                    value={String(r)}
                    variant="outline"
                    className={chipClassName}
                  >
                    {r} km
                  </ToggleGroupItem>
                ))}
                <ToggleGroupItem
                  value="anywhere"
                  variant="outline"
                  className={chipClassName}
                >
                  Anywhere
                </ToggleGroupItem>
              </ToggleGroup>
            </FieldSet>
          </DrawerBody>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button type="button">Done</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}

function ChurchSelect({
  value,
  onPick,
}: {
  value: string;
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
    <Select
      value={value}
      onValueChange={(v) => onPick(v === MY_LOCATION ? null : v)}
    >
      <SelectTrigger aria-label="Look near" className="w-full">
        <SelectValue />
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
  );
}

// Shown in place of a list when there is nowhere to measure from: the
// position was refused and no Church was worked out.
export function NearPick({
  what,
  onChoose,
  onAnywhere,
}: {
  what: string;
  onChoose: () => void;
  onAnywhere: () => void;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MapPin />
        </EmptyMedia>
        <EmptyTitle>See {what} near you</EmptyTitle>
        <EmptyDescription>
          We couldn&apos;t get your location. Choose a church to look near, or
          look anywhere.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" onClick={onChoose}>
          Choose a church
        </Button>
        <Button type="button" variant="ghost" onClick={onAnywhere}>
          Show {what} anywhere
        </Button>
      </EmptyContent>
    </Empty>
  );
}
