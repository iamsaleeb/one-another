"use server";

import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import type { EventCardItem } from "@/lib/types/pagination";
import type { NamedChurch, NearOrigin, NearResult, Point } from "../lib/near";
import { nearQuerySchema } from "../validations/near";
import {
  getChurchesWithPoint,
  getChurchPoint,
  getNearbyChurches,
  getNearbyEvents,
  getUsualChurchPoint,
} from "../dal/nearby";

// Server actions, so a position travels in a request body: never in a URL,
// where it would end up in logs and history. It is used and forgotten.

type Query = z.input<typeof nearQuerySchema>;

async function measureFrom(
  origin: NearOrigin
): Promise<{ church: NamedChurch | null; point: Point } | null> {
  if (origin && "latitude" in origin) return { church: null, point: origin };
  if (origin) return getChurchPoint(origin.churchId);
  const userId = await getSessionUserId();
  return userId ? getUsualChurchPoint(userId) : null;
}

export async function nearbyEventsAction(
  query: Query,
  cursor: string | null
): Promise<NearResult<{ items: EventCardItem[]; nextCursor: string | null }>> {
  const { origin, radius } = nearQuerySchema.parse(query);
  const after = z.string().max(64).nullable().parse(cursor);
  const from = await measureFrom(origin);
  if (!from) return null;
  return {
    church: from.church,
    ...(await getNearbyEvents(from.point, radius, after)),
  };
}

export async function nearbyChurchesAction(
  query: Query
): Promise<NearResult<{ items: Array<{ id: string; distance: number }> }>> {
  const { origin, radius } = nearQuerySchema.parse(query);
  const from = await measureFrom(origin);
  if (!from) return null;
  return {
    church: from.church,
    items: await getNearbyChurches(from.point, radius),
  };
}

export async function churchesToMeasureFromAction(): Promise<NamedChurch[]> {
  return getChurchesWithPoint();
}
