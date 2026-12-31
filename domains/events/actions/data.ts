"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { EVENT_CARD_INCLUDE } from "@/domains/events/lib/card-include";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import type { EventCardItem } from "@/lib/types/pagination";

const PAGE_SIZE = 10;

export async function getEventById(id: string) {
  cacheTag(`event-${id}`);
  cacheLife("hours");
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      church: { select: { id: true, name: true } },
      organiser: { select: { id: true, name: true } },
      series: {
        select: {
          id: true,
          name: true,
          churchId: true,
          organiserId: true,
          cancelledAt: true,
          removedAt: true,
          removalReason: true,
        },
      },
      _count: { select: { attendees: true } },
    },
  });
  // It shows its Organiser's and its Series' names.
  if (event?.organiserId) cacheTag(`organiser-${event.organiserId}`);
  if (event?.seriesId) cacheTag(`series-${event.seriesId}`);
  return event;
}

export async function getEventAttendees(eventId: string) {
  cacheTag(`event-${eventId}`);
  cacheLife("minutes");
  const attendees = await prisma.eventAttendee.findMany({
    where: { eventId },
    select: {
      id: true,
      selectedDays: true,
      user: { select: { id: true, name: true, email: true } },
      // Shown at a glance; the other answers are on the responses page.
      responses: {
        where: { answer: { not: null }, question: { type: "PHONE" } },
        select: { id: true, answer: true },
        orderBy: { question: { order: "asc" } },
      },
      _count: { select: { responses: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return attendees.map(({ responses, _count, ...attendee }) => ({
    ...attendee,
    phones: responses,
    answerCount: _count.responses,
  }));
}

// A personal list goes stale whenever one of its Events changes, and every
// Event lifecycle change invalidates `event-${id}`.
function tagEachEvent(items: Array<{ id: string }>) {
  if (items.length > 0) cacheTag(...items.map((e) => `event-${e.id}`));
}

// A page of the user's own Events still to come, in date order, each marked
// with whether they registered for it.
async function myEventsPage(
  userId: string,
  cursor: string | null,
  where: Prisma.EventWhereInput
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  const rows = await prisma.event.findMany({
    where: { ...upcomingPublicEvents(), ...where },
    orderBy: [{ datetime: "asc" }, { id: "asc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      ...EVENT_CARD_INCLUDE,
      attendees: { where: { userId }, select: { id: true }, take: 1 },
    },
  });
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  tagEachEvent(page);
  return {
    items: page.map(({ attendees, ...event }) => ({
      ...event,
      isRegistered: attendees.length > 0,
    })),
    nextCursor: hasMore ? (rows[PAGE_SIZE - 1]?.id ?? null) : null,
  };
}

// The user's Events: everything still to come that they saved, registered
// for, or follow the Series of.
export async function getMyEventsPaged(
  userId: string,
  cursor: string | null
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  // `events-list` too: a session published in, or a deletion of, a Series
  // the user follows changes this list without touching their own tags.
  cacheTag(`user-events-${userId}`, "events-list");
  cacheLife("minutes");
  return myEventsPage(userId, cursor, {
    OR: [
      { attendees: { some: { userId } } },
      { savedBy: { some: { userId } } },
      { series: { followers: { some: { userId } } } },
    ],
  });
}

// Only the Events the user registered for, still to come.
export async function getMyRegistrationsPaged(
  userId: string,
  cursor: string | null
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  // `events-list` too: a restored Event returns to this list without touching
  // the user's own tags.
  cacheTag(`user-events-${userId}`, "events-list");
  cacheLife("minutes");
  return myEventsPage(userId, cursor, {
    attendees: { some: { userId } },
  });
}

export async function getFollowedChurchEventsPaged(
  userId: string,
  cursor: string | null
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  cacheTag("events-list", `user-follows-${userId}`);
  cacheLife("minutes");
  const rows = await prisma.event.findMany({
    where: {
      church: { followers: { some: { userId } } },
      ...upcomingPublicEvents(),
    },
    orderBy: [{ datetime: "asc" }, { id: "asc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: EVENT_CARD_INCLUDE,
  });
  const hasMore = rows.length > PAGE_SIZE;
  return {
    items: hasMore ? rows.slice(0, PAGE_SIZE) : rows,
    nextCursor: hasMore ? (rows[PAGE_SIZE - 1]?.id ?? null) : null,
  };
}

export async function getOtherChurchEventsPaged(
  userId: string | null,
  cursor: string | null
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  if (userId !== null) {
    cacheTag("events-list", `user-follows-${userId}`);
    cacheLife("minutes");
    const rows = await prisma.event.findMany({
      where: {
        church: { followers: { none: { userId } } },
        ...upcomingPublicEvents(),
      },
      orderBy: [{ datetime: "asc" }, { id: "asc" }],
      take: PAGE_SIZE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: EVENT_CARD_INCLUDE,
    });
    const hasMore = rows.length > PAGE_SIZE;
    return {
      items: hasMore ? rows.slice(0, PAGE_SIZE) : rows,
      nextCursor: hasMore ? (rows[PAGE_SIZE - 1]?.id ?? null) : null,
    };
  }

  cacheTag("events-list");
  cacheLife("minutes");
  const rows = await prisma.event.findMany({
    where: upcomingPublicEvents(),
    orderBy: [{ datetime: "asc" }, { id: "asc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: EVENT_CARD_INCLUDE,
  });
  const hasMore = rows.length > PAGE_SIZE;
  return {
    items: hasMore ? rows.slice(0, PAGE_SIZE) : rows,
    nextCursor: hasMore ? (rows[PAGE_SIZE - 1]?.id ?? null) : null,
  };
}

// Whether the user saved this Event themselves, not through a Series follow
// or registering.
export async function getIsEventSaved(
  eventId: string,
  userId: string
): Promise<boolean> {
  cacheTag(`user-saved-${userId}-${eventId}`, `event-${eventId}`);
  cacheLife("seconds");
  const record = await prisma.savedEvent.findUnique({
    where: { userId_eventId: { userId, eventId } },
    select: { id: true },
  });
  return record !== null;
}
