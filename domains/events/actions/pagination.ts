"use server";

import { auth } from "@/auth";
import type { EventCardItem } from "@/lib/types/pagination";
import {
  getMyEventsPaged,
  getMyRegistrationsPaged,
  getEventsNotByCreatorPaged,
  getFollowedChurchEventsPaged,
  getOtherChurchEventsPaged,
} from "./data";
import { getManageableEventsPaged } from "../dal/manageable";

interface Page {
  items: EventCardItem[];
  nextCursor: string | null;
}

const empty: Page = { items: [], nextCursor: null };

export async function loadMoreMyEventsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  if (!session?.user?.id) return empty;
  return getMyEventsPaged(session.user.id, cursor);
}

export async function loadMoreMyRegistrationsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  if (!session?.user?.id) return empty;
  return getMyRegistrationsPaged(session.user.id, cursor);
}

export async function loadMoreManageableEventsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  if (!session?.user?.id) return empty;
  return getManageableEventsPaged(cursor);
}

export async function loadMoreCommunityEventsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  if (!session?.user?.id) return empty;
  return getEventsNotByCreatorPaged(session.user.id, cursor);
}

export async function loadMoreFollowedEventsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  if (!session?.user?.id) return empty;
  return getFollowedChurchEventsPaged(session.user.id, cursor);
}

export async function loadMoreOtherEventsAction(
  cursor: string | null
): Promise<Page> {
  const session = await auth();
  return getOtherChurchEventsPaged(session?.user?.id ?? null, cursor);
}
