"use client";

import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type RoleBadgeRole =
  "PLATFORM_ADMIN" | "CHURCH_ADMIN" | "EVENT_MANAGER" | "EVENT_CREATOR";

const ROLE_LABELS: Record<RoleBadgeRole, string> = {
  PLATFORM_ADMIN: "Platform Admin",
  CHURCH_ADMIN: "Church Admin",
  EVENT_MANAGER: "Event Manager",
  EVENT_CREATOR: "Event Creator",
};

const ROLE_DESCRIPTIONS: Record<RoleBadgeRole, string> = {
  PLATFORM_ADMIN: "Full access across all churches and events on the platform.",
  CHURCH_ADMIN:
    "Full control of their church — events, series, and member management.",
  EVENT_MANAGER:
    "Can create, publish, and manage events and series for their church.",
  EVENT_CREATOR:
    "Can create events for their church and edit the events they created.",
};

// A tap opens the description: a Popover, not a Tooltip, as a touch screen
// has no hover.
export function RoleBadge({ role }: { role: RoleBadgeRole }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="touch-target relative mt-1 rounded-md">
          <Badge variant="secondary" className="gap-1">
            <Shield className="h-3 w-3" />
            {ROLE_LABELS[role]}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" className="w-56 text-center text-sm">
        {ROLE_DESCRIPTIONS[role]}
      </PopoverContent>
    </Popover>
  );
}
