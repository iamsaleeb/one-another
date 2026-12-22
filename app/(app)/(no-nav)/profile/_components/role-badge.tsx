"use client";

import { useState } from "react";
import { Shield } from "lucide-react";
import type { PlatformRole } from "@prisma/client";
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type RoleOn,
} from "@/domains/roles/lib/roles";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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

export function RoleBadge({ role }: { role: RoleBadgeRole }) {
  const [open, setOpen] = useState(false);
  const { label, description } = badgeText(role);

  return (
    <TooltipProvider>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <Badge
            variant="secondary"
            className="mt-1 cursor-pointer gap-1"
            onClick={() => setOpen((v) => !v)}
          >
            <Shield className="h-3 w-3" />
            {label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-56 text-center">
          {description}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
