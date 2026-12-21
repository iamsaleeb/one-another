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
  metresTo,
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

const NONE = { items: [], nextCursor: null };

// With `following`, only the Events of Churches the user follows.
export async function nearbyEventsAction(
  query: Query,
  cursor: string | null,
  following = false
): Promise<NearResult<{ items: EventCardItem[]; nextCursor: string | null }>> {
  const { origin, radius } = nearQuerySchema.parse(query);
  const after = z.string().max(64).nullable().parse(cursor);
  const followerId = z.boolean().parse(following)
    ? await getSessionUserId()
    : null;
  if (following && !followerId) return { church: null, ...NONE };
  const from = await measureFrom(origin);
  if (!from) return null;
  return {
    church: from.church,
    ...(await getNearbyEvents(from.point, radius, after, followerId)),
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

// The addresses search results are at: a page's worth, at most.
const addressIdsSchema = z.array(z.string().max(64)).max(200);

// How far each of these addresses is, if in range, for search results to
// filter and show. Only these, so nothing else's whereabouts gets out.
export async function nearbyAddressesAction(
  query: Query,
  addressIds: string[]
): Promise<NearResult<{ metres: Record<string, number> }>> {
  const { origin, radius } = nearQuerySchema.parse(query);
  const ids = addressIdsSchema.parse(addressIds);
  const from = await measureFrom(origin);
  if (!from) return null;
  const metres = await metresTo(from.point, radius);
  return {
    church: from.church,
    metres: Object.fromEntries(
      ids.flatMap((id) => {
        const m = metres.get(id);
        return m === undefined ? [] : [[id, m] as const];
      })
    ),
  };
}

export async function churchesToMeasureFromAction(): Promise<NamedChurch[]> {
  return getChurchesWithPoint();
}
