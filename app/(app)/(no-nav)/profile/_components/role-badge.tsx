"use client";

import { Shield } from "lucide-react";
import type { PlatformRole } from "@prisma/client";
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type RoleOn,
} from "@/domains/roles/lib/roles";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type RoleBadgeRole = PlatformRole | RoleOn<"CHURCH">;

// A platform admin isn't a role on any resource, so it has its own words.
function badgeText(role: RoleBadgeRole): {
  label: string;
  description: string;
} {
  return role === "PLATFORM_ADMIN"
    ? {
        label: "Platform Admin",
        description:
          "Full access across all churches and events on the platform.",
      }
    : { label: ROLE_LABELS[role], description: `${ROLE_DESCRIPTIONS[role]}.` };
}

// Tap it to read what the role may do. A Popover, as a Tooltip needs a mouse.
export function RoleBadge({ role }: { role: RoleBadgeRole }) {
  const { label, description } = badgeText(role);

  return (
    <Popover>
      <PopoverTrigger className="touch-hitbox mt-1 w-fit rounded-full">
        <Badge variant="secondary">
          <Shield />
          {label}
        </Badge>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={label}
        className="w-auto max-w-64 text-sm"
      >
        {description}
      </PopoverContent>
    </Popover>
  );
}
