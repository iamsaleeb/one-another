import type {
  ReportReason,
  ReportTargetType,
  ResourceType,
} from "@prisma/client";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { MANAGE_ROUTES } from "@/lib/manage-routes";

// What a Report can be about (see Report in GLOSSARY.md). Type-only imports
// from Prisma, so client components may use it.

export interface ReportTarget {
  type: ReportTargetType;
  id: string;
}

// The target as it stood when it was reported, as it may be edited since.
export interface ReportSnapshot {
  name: string;
  text: string | null;
  photoUrl: string | null;
  // Where the reporter saw a person; null for anything else.
  seenOn: { type: ResourceType; id: string; name: string } | null;
}

export const TARGET_LABELS: Record<ReportTargetType, string> = {
  EVENT: "Event",
  SERIES: "Series",
  ORGANISER: "Organiser",
  CHURCH: "Church",
  USER: "Person",
};

export const REASON_LABELS: Record<ReportReason, string> = {
  OFFENSIVE: "Offensive or hateful",
  HARASSMENT: "Harassment",
  SEXUAL: "Sexual",
  VIOLENT: "Violent or dangerous",
  SPAM: "Spam or misleading",
  OTHER: "Something else",
};

// Its own page. A person has none.
export function targetHref({ type, id }: ReportTarget): string | null {
  return type === "USER" ? null : `/${RESOURCE_PATHS[type]}/${id}`;
}

// Where a platform admin reviews the reports about it.
export function reportHref({ type, id }: ReportTarget): string {
  return `${MANAGE_ROUTES.reports}/${type.toLowerCase()}/${id}`;
}

// The target a review address names, if it is one.
export function targetFromPath(type: string, id: string): ReportTarget | null {
  const upper = type.toUpperCase();
  return type === type.toLowerCase() && upper in TARGET_LABELS
    ? { type: upper as ReportTargetType, id }
    : null;
}
