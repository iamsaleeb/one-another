import "server-only";
import { z } from "zod";

import { updateTag } from "next/cache";
import { NotificationType, type Prisma } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import { isValidTimeZone } from "@/lib/datetime";
import {
  eventSubject,
  type Action,
  type AppAbility,
} from "@/domains/roles/lib/ability";
import {
  missingOrForbidden,
  resolveWrite,
  scopedTo as scopedToType,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import { grantCreator } from "@/domains/roles/access";
import { checkPlace } from "@/domains/locations/dal/check-place";
import {
  cancelManyNotifications,
  queueNotificationForUsers,
  syncEventReminders,
} from "@/domains/notifications/queue";
import { categoryChoiceError, getCategory } from "./categories";
import {
  belongsToChurch,
  NOT_THIS_CHURCH,
} from "@/domains/organisers/lib/belongs";
import { monthDayIn } from "./categories/season";
import { checkDetails, readDetails } from "./categories/details";
import { hasEnded, hasHappened } from "./lib/timing";
import { isPubliclyVisible, publishedEvent } from "./lib/visibility";
import { lockedQuestionsError, syncEventQuestions } from "./questions/dal";
import { checkAnswers, saveAnswers } from "./questions/responses";
import type { ResponseInput } from "./questions/validations";
import { chosenDays, openDays } from "./registration/rules";
import { createEventSchema, type SaveDraftInput } from "./validations/event";

// The Event lifecycle (see GLOSSARY.md): every change to an Event's state, and
// everything that must follow from it. A change commits together with the
// notifications it queues or withdraws and the Creator Grant it gives; the
// pages it made stale are invalidated once it has committed. Callers say what
// happened and never clean up after it.

export type LifecycleError =
  { error: string } | { fieldErrors: Record<string, string[]> };

type Done = Record<string, never>;

function failed<T extends object>(
  result: T | LifecycleError
): result is LifecycleError {
  return "error" in result || "fieldErrors" in result;
}

// Fan-out to every follower of a large Series stays inside one transaction.
const TRANSACTION = { timeout: 15_000 };

const IN_THE_PAST = "Date must be in the future";
const END_BEFORE_START = "End must be after the start";
const HAPPENED = "This event has already happened.";
const PUBLISHED_DRAFT = "A published event cannot go back to draft.";
const PUBLISHED_DELETE = "A published event cannot be deleted.";
const UNREADABLE_DETAILS =
  "This event's details are incomplete or couldn't be loaded, so it can't be published.";

// ---------------------------------------------------------------------------
// Input: one normaliser for create and save

// An Event's Organiser after a save (see Organiser in GLOSSARY.md). A
// published Event keeps its own. A draft takes the one sent, or keeps its
// own when none is sent; a draft that moved Church drops one that isn't part
// of its new Church rather than failing.
async function organiserAfterSave(
  db: Db,
  existing: { isDraft: boolean; churchId: string; organiserId: string | null },
  churchId: string | undefined,
  sent: string | null | undefined
): Promise<string | null> {
  if (!existing.isDraft) return existing.organiserId;
  const moved = churchId !== existing.churchId;
  const wanted =
    sent !== undefined ? sent || null : moved ? null : existing.organiserId;
  if (
    wanted &&
    moved &&
    churchId &&
    !(await belongsToChurch(db, wanted, churchId))
  )
    return null;
  return wanted;
}

// The Event's Owning Church, its Organiser if it has one, and its Series if
// it is a session of one.
interface Home {
  churchId: string;
  organiserId: string | null;
  seriesId: string | null;
}

interface Normalised extends Home {
  fields: Omit<
    Prisma.EventUncheckedCreateInput,
    "churchId" | "organiserId" | "seriesId" | "isDraft" | "createdById"
  >;
}

// The wizard sends both the browser's ISO instant and the raw inputs; the
// instant wins, since only the browser knows the user's timezone.
function parseDatetime(
  iso: string | undefined,
  date: string | undefined,
  time: string | undefined
): Date | null | "invalid" {
  const raw = iso || (date && time ? `${date}T${time}` : null);
  if (!raw) return null;
  const datetime = new Date(raw);
  return Number.isNaN(datetime.getTime()) ? "invalid" : datetime;
}

// Turns form input into the stored shape. A draft may be incomplete; a
// published Event must pass the complete schema however it was saved, since
// auto-save sends whatever the form holds.
async function normalise(
  db: Db,
  input: SaveDraftInput,
  isDraft: boolean,
  // Left out when it is new.
  was?: { atChurch: boolean; addressId: string | null; isDraft: boolean }
): Promise<Normalised | LifecycleError> {
  const datetime = parseDatetime(input.datetimeISO, input.date, input.time);
  if (datetime === "invalid")
    return { fieldErrors: { date: ["Invalid date or time"] } };
  const endDatetime = parseDatetime(
    input.endDatetimeISO,
    input.endDate,
    input.endTime
  );
  if (endDatetime === "invalid")
    return { fieldErrors: { endDate: ["Invalid end date or time"] } };

  // An Event in a Series always lives in that Series' Church and has its
  // Organiser.
  const seriesId = input.seriesId || null;
  let churchId = input.churchId;
  let organiserId = input.organiserId || null;
  if (seriesId) {
    const series = await db.series.findUnique({
      where: { id: seriesId },
      select: { churchId: true, organiserId: true },
    });
    churchId = series?.churchId;
    organiserId = series?.organiserId ?? null;
  }
  if (!churchId) return { fieldErrors: { churchId: ["Church is required"] } };
  if (
    organiserId &&
    !seriesId &&
    !(await belongsToChurch(db, organiserId, churchId))
  )
    return { fieldErrors: { organiserId: [NOT_THIS_CHURCH] } };

  if (!isDraft) {
    const complete = createEventSchema.safeParse(input);
    if (!complete.success)
      return { fieldErrors: z.flattenError(complete.error).fieldErrors };
    // An Event that has happened is never saved through here, so a published
    // Event is always still to come.
    if (datetime && datetime <= new Date())
      return { fieldErrors: { date: [IN_THE_PAST] } };
    if (datetime && endDatetime && endDatetime <= datetime)
      return { fieldErrors: { endDate: [END_BEFORE_START] } };
  }

  const place = await checkPlace(db, input, churchId, {
    complete: !isDraft,
    was,
  });
  if ("fieldErrors" in place) return place;

  // Category details are checked against the Category being saved, so a
  // draft that changes Category keeps none of its old one's.
  const details = checkDetails(input.category, input.details, {
    draft: isDraft,
  });
  if ("issues" in details)
    return { fieldErrors: { details: details.issues.map((i) => i.message) } };

  // The Category's rules win over what was sent: one that requires
  // registration always takes it, and only one that allows partial days may
  // turn them on. Without registration there is nothing to limit or collect.
  const category = getCategory(input.category);
  const registers =
    category?.registration === "required" ||
    (input.requiresRegistration ?? false);
  const partialDays =
    registers && !!category?.partialDays && (input.allowPartialDays ?? false);
  return {
    churchId,
    organiserId,
    seriesId,
    fields: {
      title: input.title || "",
      datetime,
      endDatetime,
      // Kept as it was when the save names no zone, or one this runtime
      // does not know.
      timezone:
        input.timezone && isValidTimeZone(input.timezone)
          ? input.timezone
          : undefined,
      location: input.location || null,
      ...place,
      category: input.category || "",
      description: input.description || "",
      requiresRegistration: registers,
      capacity: registers ? (input.capacity ?? null) : null,
      allowPartialDays: partialDays,
      categoryDetails: details.value as Prisma.InputJsonObject,
      price: input.price ?? null,
      photoUrl: input.photoUrl ?? null,
    },
  };
}

// ---------------------------------------------------------------------------
// Permission-scoped reads

function scopedTo(ability: AppAbility, action: Action, id: string) {
  return scopedToType(ability, action, "Event", id);
}

// Loads an Event the Ability may act on, telling "missing" apart from
// "forbidden" only after the scoped read has failed.
async function findForAction<S extends Prisma.EventSelect>(
  db: Db,
  ability: AppAbility,
  action: Action,
  id: string,
  select: S
): Promise<Prisma.EventGetPayload<{ select: S }> | { error: string }> {
  const event = await db.event.findFirst({
    where: scopedTo(ability, action, id),
    select,
  });
  if (event) return event as Prisma.EventGetPayload<{ select: S }>;
  return missingOrForbidden(await db.event.count({ where: { id } }), "Event");
}

// ---------------------------------------------------------------------------
// Consequences

const seriesSessionKey = (seriesId: string, eventId: string) =>
  `${seriesId}:${eventId}`;

// Who hears about an Event (see Audience in GLOSSARY.md): its Attendees, those
// who saved it, and the followers of its Series. With `userId`, just whether
// that user does.
async function audienceIds(
  db: Db,
  eventId: string,
  userId?: string
): Promise<string[]> {
  const users = await db.user.findMany({
    where: {
      ...(userId ? { id: userId } : {}),
      OR: [
        { eventAttendances: { some: { eventId } } },
        { savedEvents: { some: { eventId } } },
        {
          seriesFollows: {
            some: { series: { events: { some: { id: eventId } } } },
          },
        },
      ],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

async function registrationsBecomeSaves(db: Db, eventId: string) {
  const attendees = await db.eventAttendee.findMany({
    where: { eventId },
    select: { userId: true },
  });
  if (attendees.length === 0) return;
  await db.savedEvent.createMany({
    data: attendees.map(({ userId }) => ({ eventId, userId })),
    skipDuplicates: true,
  });
  await db.eventAttendee.deleteMany({ where: { eventId } });
}

async function notifySeriesFollowers(
  db: Db,
  seriesId: string,
  title: string,
  eventId: string
) {
  const followers = await db.seriesFollower.findMany({
    where: { seriesId },
    select: { userId: true },
  });
  await queueNotificationForUsers(
    followers.map((f) => f.userId),
    {
      type: NotificationType.NEW_SERIES_SESSION,
      title: "New Session Added",
      body: `A new session has been added: ${title}`,
      data: { type: "new_session", seriesId, eventId },
      dedupeKey: seriesSessionKey(seriesId, eventId),
    },
    db
  );
}

async function withdrawSeriesSession(
  db: Db,
  seriesId: string,
  eventId: string
) {
  await cancelManyNotifications(
    {
      type: NotificationType.NEW_SERIES_SESSION,
      dedupeKey: seriesSessionKey(seriesId, eventId),
    },
    db
  );
}

// Reminders follow one rule rather than a fix per transition: after any change
// the Event's reminders are made to match it (see syncEventReminders). A
// deleted Event has none. With `only`, just that user's reminder is synced:
// one user joining or leaving the Audience costs one row, not one per member.
async function syncReminders(
  db: Db,
  eventId: string,
  only?: { userId: string }
) {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { title: true, datetime: true, isDraft: true, cancelledAt: true },
  });
  const audience = event ? await audienceIds(db, eventId, only?.userId) : [];
  await syncEventReminders(
    {
      id: eventId,
      title: event?.title ?? "",
      datetime: event?.datetime ?? null,
      live: !!event && !event.isDraft && !event.cancelledAt,
    },
    audience,
    db,
    only
  );
}

const cancelledKey = (eventId: string) => `cancelled:${eventId}`;

async function notifyAudienceCancelled(db: Db, eventId: string, title: string) {
  await queueNotificationForUsers(
    await audienceIds(db, eventId),
    {
      type: NotificationType.EVENT_CANCELLED,
      title: "Event Cancelled",
      body: `${title} has been cancelled`,
      data: { type: "event_cancelled", eventId },
      dedupeKey: cancelledKey(eventId),
    },
    db
  );
}

async function withdrawCancelledNotice(db: Db, eventId: string) {
  await cancelManyNotifications(
    {
      type: NotificationType.EVENT_CANCELLED,
      dedupeKey: cancelledKey(eventId),
    },
    db
  );
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale {
  id: string;
  churchIds: Array<string | null>;
  seriesIds: Array<string | null>;
  // The Event joined or left the public Church lists.
  listsChanged?: boolean;
}

function invalidate(...events: Stale[]) {
  const tags = new Set<string>();
  for (const { id, churchIds, seriesIds, listsChanged } of events) {
    const churches = churchIds.filter((c): c is string => !!c);
    const series = seriesIds.filter((s): s is string => !!s);

    tags.add("events-list");
    tags.add(`event-${id}`);
    tags.add(`event-questions-${id}`);
    if (listsChanged && churches.length > 0) tags.add("churches");
    churches.forEach((c) => tags.add(`church-${c}`));
    if (series.length > 0) tags.add("series");
    series.forEach((s) => tags.add(`series-${s}`));
  }
  tags.forEach((tag) => updateTag(tag));
}

// ---------------------------------------------------------------------------
// Transitions

export async function createEvent(
  input: SaveDraftInput,
  opts?: WriteOptions
): Promise<LifecycleError | { id: string }> {
  const { ability, userId } = await resolveWrite(opts);
  const isDraft = input.isDraft ?? false;

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | ({ id: string } & Home)> => {
      // A Category must be open to be chosen (see Season in GLOSSARY.md).
      const closed = categoryChoiceError(
        { category: input.category },
        monthDayIn(new Date(), input.timezone)
      );
      if (closed) return closed;
      const n = await normalise(tx, input, isDraft);
      if (failed(n)) return n;
      const { churchId, organiserId, seriesId } = n;
      if (
        !ability.can(
          "create",
          eventSubject({ churchId, organiserId, seriesId })
        )
      )
        return { error: "Unauthorised." };

      const { id } = await tx.event.create({
        data: {
          ...n.fields,
          isDraft,
          churchId,
          organiserId,
          seriesId,
          createdById: userId,
        },
        select: { id: true },
      });
      if (n.fields.requiresRegistration && input.questions?.length)
        await syncEventQuestions(id, input.questions, userId, tx);
      await grantCreator(tx, ability, userId, id, { churchId, organiserId });
      if (!isDraft && seriesId) {
        await notifySeriesFollowers(tx, seriesId, n.fields.title, id);
        // Its Series' followers are its Audience from the start.
        await syncReminders(tx, id);
      }
      return { id, churchId, organiserId, seriesId };
    },
    TRANSACTION
  );
  if (failed(result)) return result;

  invalidate({
    id: result.id,
    churchIds: [result.churchId],
    seriesIds: [result.seriesId],
    listsChanged: !isDraft,
  });
  return { id: result.id };
}

// Every save of an Event's form, auto-save included. Publishing is a change
// of `isDraft` within a save (the wizard publishes by saving), so it is
// detected here rather than called separately. It is one-way: a published
// Event never goes back to draft. An omitted isDraft keeps the current state.
export async function saveEvent(
  id: string,
  input: SaveDraftInput,
  opts?: WriteOptions
): Promise<LifecycleError | Done> {
  const { ability, userId } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | Stale> => {
      // Held throughout, so nobody registers between the checks and the save.
      await lockEvent(tx, id);
      const existing = await findForAction(tx, ability, "update", id, {
        churchId: true,
        organiserId: true,
        isDraft: true,
        seriesId: true,
        category: true,
        categoryDetails: true,
        datetime: true,
        requiresRegistration: true,
        atChurch: true,
        addressId: true,
      });
      if ("error" in existing) return existing;

      // An Event that has happened is read-only (see GLOSSARY.md).
      if (hasHappened(existing)) return { error: HAPPENED };
      if (!existing.isDraft && input.isDraft) return { error: PUBLISHED_DRAFT };

      // An Event's Series is fixed when it is created, and its Church,
      // Organiser and Category once it has been published (see Owning
      // Church, Organiser and Category in GLOSSARY.md). A draft may still
      // change Church or Organiser: that places it afresh, so it needs the
      // authority to create an Event there.
      const isDraft = input.isDraft ?? existing.isDraft;
      const publishing = existing.isDraft && !isDraft;
      // A published Event keeps its Category, open or not, whatever was sent.
      const category = existing.isDraft
        ? input.category
        : (existing.category as SaveDraftInput["category"]);
      const closed = categoryChoiceError(
        { category, previous: existing.category, publishing },
        monthDayIn(new Date(), input.timezone)
      );
      if (closed) return closed;
      const n = await normalise(
        tx,
        {
          ...input,
          seriesId: existing.seriesId ?? undefined,
          churchId: existing.isDraft ? input.churchId : existing.churchId,
          organiserId: await organiserAfterSave(
            tx,
            existing,
            existing.isDraft ? input.churchId : existing.churchId,
            input.organiserId
          ),
          category,
        },
        isDraft,
        existing
      );
      if (failed(n)) return n;
      const { churchId, organiserId, seriesId } = n;

      const moved =
        churchId !== existing.churchId || organiserId !== existing.organiserId;
      if (
        moved &&
        !ability.can(
          "create",
          eventSubject({ churchId, organiserId, seriesId })
        )
      )
        return { error: "Unauthorised." };

      if (
        publishing &&
        !ability.can(
          "publish",
          eventSubject({
            id,
            churchId: existing.churchId,
            organiserId: existing.organiserId,
            seriesId: existing.seriesId,
          })
        )
      )
        return { error: "Unauthorised." };

      // Without registration there is nobody to ask, so there are no
      // questions, answered or not.
      const { requiresRegistration } = n.fields;
      const questions = requiresRegistration ? input.questions : [];
      if (requiresRegistration && questions) {
        const locked = await lockedQuestionsError(tx, id, questions);
        if (locked) return { error: locked };
      }

      // A save that sends no details, in the Category the Event already has,
      // keeps the stored ones: the edit page sends none when it couldn't
      // read them, so they are never replaced by defaults.
      const { categoryDetails, ...fields } = n.fields;
      const keepDetails =
        input.details === undefined && fields.category === existing.category;
      // Kept details were never checked here, so publishing checks them as
      // stored: what can't be read, or isn't complete, can't go public.
      if (
        keepDetails &&
        publishing &&
        getCategory(fields.category)?.details &&
        // Read as the published Event it would become.
        !readDetails({ ...existing, id, isDraft: false })
      )
        return { fieldErrors: { details: [UNREADABLE_DETAILS] } };
      await tx.event.update({
        where: scopedTo(ability, "update", id),
        data: {
          ...fields,
          ...(keepDetails ? {} : { categoryDetails }),
          isDraft,
          churchId,
          organiserId,
          seriesId,
        },
      });
      // As if created there: the mover keeps editing it.
      if (moved)
        await grantCreator(tx, ability, userId, id, { churchId, organiserId });

      // With registration turned off the Event has no Attendees. Each one
      // keeps hearing about it as a user who saved it.
      if (existing.requiresRegistration && !requiresRegistration)
        await registrationsBecomeSaves(tx, id);
      // After that, as the answers that lock questions go with the Attendees.
      if (questions !== undefined)
        await syncEventQuestions(id, questions, userId, tx);

      await syncReminders(tx, id);

      // A session that just became public is news to its Series' followers.
      if (publishing && seriesId)
        await notifySeriesFollowers(tx, seriesId, n.fields.title, id);

      return {
        id,
        churchIds: [existing.churchId, churchId],
        seriesIds: [seriesId],
        listsChanged: publishing,
      };
    },
    TRANSACTION
  );
  if (failed(result)) return result;

  invalidate(result);
  return {};
}

export async function cancelEvent(
  id: string,
  reason: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Stale> => {
      const event = await findForAction(tx, ability, "update", id, {
        churchId: true,
        title: true,
        seriesId: true,
        isDraft: true,
        datetime: true,
      });
      if ("error" in event) return event;
      if (hasHappened(event)) return { error: HAPPENED };

      await tx.event.update({
        where: scopedTo(ability, "update", id),
        data: { cancelledAt: new Date(), cancellationReason: reason },
      });
      await syncReminders(tx, id);
      // Uncancelling does not send it again: "new session" would be stale.
      if (event.seriesId) await withdrawSeriesSession(tx, event.seriesId, id);
      await notifyAudienceCancelled(tx, id, event.title);

      return { id, churchIds: [event.churchId], seriesIds: [event.seriesId] };
    },
    TRANSACTION
  );
  if ("error" in result) return result;

  invalidate(result);
  return {};
}

export async function uncancelEvent(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Stale> => {
      const event = await findForAction(tx, ability, "update", id, {
        churchId: true,
        seriesId: true,
        isDraft: true,
        datetime: true,
      });
      if ("error" in event) return event;
      if (hasHappened(event)) return { error: HAPPENED };

      await tx.event.update({
        where: scopedTo(ability, "update", id),
        data: { cancelledAt: null, cancellationReason: null },
      });
      await syncReminders(tx, id);
      await withdrawCancelledNotice(tx, id);

      return { id, churchIds: [event.churchId], seriesIds: [event.seriesId] };
    },
    TRANSACTION
  );
  if ("error" in result) return result;

  invalidate(result);
  return {};
}

export async function deleteEvent(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Stale> => {
      const event = await findForAction(tx, ability, "delete", id, {
        churchId: true,
        seriesId: true,
        isDraft: true,
      });
      if ("error" in event) return event;
      // Only a draft is deleted (see Published in GLOSSARY.md). No one can
      // have attended it or heard about it, so nothing follows.
      if (!event.isDraft) return { error: PUBLISHED_DELETE };

      await tx.event.delete({ where: scopedTo(ability, "delete", id) });

      return { id, churchIds: [event.churchId], seriesIds: [event.seriesId] };
    },
    TRANSACTION
  );
  if ("error" in result) return result;

  invalidate(result);
  return {};
}

// ---------------------------------------------------------------------------
// Attendance and saving
//
// An Attendee joining or leaving, or a user saving or unsaving, is an Event
// change too: their reminder and the Event's pages follow it. Each runs under
// a lock on the Event row, so it sees the Event as a concurrent cancel or save
// leaves it, and capacity is counted with no other join in flight. Neither
// needs a Grant, only a signed-in user.

export interface Registration {
  selectedDays?: string[];
  responses?: ResponseInput[];
}

const SIGNED_OUT = "You must be signed in.";
const CANCELLED = "This event has been cancelled.";
const ENDED = "This event has ended.";
const FULLY_BOOKED = "Sorry, this event is fully booked.";
const NO_REGISTRATION = "This event doesn't take registrations.";

async function lockEvent(tx: Db, id: string) {
  await tx.$queryRaw`SELECT 1 FROM events WHERE id = ${id} FOR UPDATE`;
}

// The days an Attendee comes to. An Event open to partial days keeps only the
// chosen days inside it, and needs at least one; otherwise there are none to
// keep, so a registration from before partial days were turned off loses its.
function daysToKeep(
  event: Parameters<typeof openDays>[0],
  selected?: string[]
): { error: string } | { days: string[] } {
  if (!event.allowPartialDays) return { days: [] };
  if (!event.datetime || !event.endDatetime) {
    return {
      error:
        "This event is missing its dates, so choosing days is unavailable.",
    };
  }
  const days = chosenDays(openDays(event), selected);
  if (days.length === 0) {
    return { error: "Please select at least one valid day to attend." };
  }
  return { days };
}

// Only this Attendee's view of the Event changed; public lists carry no
// attendee counts, so they stay cached.
function invalidateAttendance(id: string, userId: string) {
  [`event-${id}`, `event-questions-${id}`, `user-events-${userId}`].forEach(
    (tag) => updateTag(tag)
  );
}

// Only this user's own lists and their view of the Event changed.
function invalidateSaved(id: string, userId: string) {
  [`user-saved-${userId}-${id}`, `user-events-${userId}`].forEach((tag) =>
    updateTag(tag)
  );
}

// Only an Event that requires registration takes Attendees: registering
// enforces its capacity, chosen days and required questions. Registering again
// updates the registration and never counts twice. An Event without
// registration is saved instead (see saveEventForUser).
export async function attendEvent(
  id: string,
  registration: Registration = {},
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  // Every refusal returns before the first write, so nothing commits with it.
  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Done> => {
      await lockEvent(tx, id);
      const event = await tx.event.findUnique({
        where: { id },
        select: {
          isDraft: true,
          cancelledAt: true,
          datetime: true,
          endDatetime: true,
          timezone: true,
          requiresRegistration: true,
          capacity: true,
          allowPartialDays: true,
        },
      });
      if (!event || !isPubliclyVisible(event)) {
        return { error: "Event not found." };
      }
      if (event.cancelledAt) return { error: CANCELLED };
      // A Live Event can still be joined, an ended one cannot.
      if (hasEnded(event)) return { error: ENDED };
      if (!event.requiresRegistration) return { error: NO_REGISTRATION };

      const existing = await tx.eventAttendee.findUnique({
        where: { eventId_userId: { eventId: id, userId } },
        select: { id: true },
      });

      const chosen = daysToKeep(event, registration.selectedDays);
      if ("error" in chosen) return chosen;
      const answers = await checkAnswers(
        tx,
        id,
        userId,
        registration.responses ?? []
      );
      if ("error" in answers) return answers;

      const { capacity } = event;
      if (
        !existing &&
        capacity != null &&
        (await tx.eventAttendee.count({ where: { eventId: id } })) >= capacity
      ) {
        return { error: FULLY_BOOKED };
      }

      const details = { selectedDays: chosen.days };
      const attendee = existing
        ? await tx.eventAttendee.update({
            where: { id: existing.id },
            data: details,
            select: { id: true },
          })
        : await tx.eventAttendee.create({
            data: { eventId: id, userId, ...details },
            select: { id: true },
          });
      await saveAnswers(tx, attendee.id, answers);

      await syncReminders(tx, id, { userId });
      return {};
    }
  );
  if ("error" in result) return result;

  invalidateAttendance(id, userId);
  return {};
}

// Leaving is always allowed, even once the Event is cancelled or gone, and
// leaving twice changes nothing. Answers go with the Attendee.
export async function unattendEvent(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  await prisma.$transaction(async (tx) => {
    await lockEvent(tx, id);
    await tx.eventAttendee.deleteMany({ where: { eventId: id, userId } });
    await syncReminders(tx, id, { userId });
  });

  invalidateAttendance(id, userId);
  return {};
}

// Any published Event can be saved, registration or not; saving it again
// changes nothing. Saving puts the user in its Audience.
export async function saveEventForUser(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Done> => {
      await lockEvent(tx, id);
      const event = await tx.event.findUnique({
        where: { id },
        select: { isDraft: true },
      });
      if (!event || !isPubliclyVisible(event))
        return { error: "Event not found." };

      await tx.savedEvent.createMany({
        data: [{ eventId: id, userId }],
        skipDuplicates: true,
      });
      await syncReminders(tx, id, { userId });
      return {};
    }
  );
  if ("error" in result) return result;

  invalidateSaved(id, userId);
  return {};
}

// Unsaving is always allowed, and unsaving twice changes nothing. A user who
// also registered, or follows the Event's Series, stays in its Audience.
export async function unsaveEventForUser(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  await prisma.$transaction(async (tx) => {
    await lockEvent(tx, id);
    await tx.savedEvent.deleteMany({ where: { eventId: id, userId } });
    await syncReminders(tx, id, { userId });
  });

  invalidateSaved(id, userId);
  return {};
}

// ---------------------------------------------------------------------------
// A user followed or unfollowed a Series
//
// Takes the Series lifecycle's transaction. Following puts the user in the
// Audience of every session still to come, so each one's reminder is
// re-synced for them; unfollowing takes them out of those they joined only by
// following.

export async function seriesFollowChanged(
  tx: Db,
  seriesId: string,
  userId: string
) {
  const events = await tx.event.findMany({
    where: { seriesId, datetime: { gt: new Date() }, ...publishedEvent },
    select: { id: true },
    // A stable order, so two follows of one Series never lock in a cycle.
    orderBy: { id: "asc" },
  });
  // Each session is locked like any Audience change, so a concurrent cancel
  // or save is seen as it leaves the Event.
  for (const { id } of events) {
    await lockEvent(tx, id);
    await syncReminders(tx, id, { userId });
  }
}

// ---------------------------------------------------------------------------
// A user's reminder preference changed
//
// Takes the caller's transaction, so the preference and the reminders that
// follow from it commit together. Each upcoming Event the user attends gets
// their reminder re-synced at the new lead time, including one the old lead
// time had already skipped.

export async function reminderPreferenceChanged(tx: Db, userId: string) {
  const events = await tx.event.findMany({
    where: {
      OR: [
        { attendees: { some: { userId } } },
        { savedBy: { some: { userId } } },
        { series: { followers: { some: { userId } } } },
      ],
      datetime: { gt: new Date() },
      isDraft: false,
      cancelledAt: null,
    },
    select: { id: true },
  });
  for (const { id } of events) await syncReminders(tx, id, { userId });
}

// ---------------------------------------------------------------------------
// Series changes that reach their Events
//
// Trusted: the Series lifecycle has already checked that the user may delete
// the Series. A second Ability check here would refuse a Church admin
// whenever one of the Events carries someone else's Creator Grant, breaking
// the very cascade this keeps. It takes the Series lifecycle's transaction,
// so it only runs inside one, and returns what to invalidate once that
// commits.

type AfterCommit = () => void;

// The Organiser is about to be deleted: its Events stay, hosted by the
// Church itself. Their Audience and notifications don't change.
export async function organiserDeleted(
  tx: Db,
  organiserId: string
): Promise<AfterCommit> {
  const events = await tx.event.findMany({
    where: { organiserId },
    select: { id: true, churchId: true, seriesId: true },
  });
  await tx.event.updateMany({
    where: { organiserId },
    data: { organiserId: null },
  });

  return () =>
    invalidate(
      ...events.map((e) => ({
        id: e.id,
        churchIds: [e.churchId],
        seriesIds: [e.seriesId],
      }))
    );
}

// The Church is about to move. Events held there move with it, except those
// that are over: they stay where they were. Their pages carry the tag of their
// Church's address, which the move invalidates.
export async function churchMoving(
  tx: Db,
  churchId: string,
  oldAddressId: string | null
): Promise<void> {
  await tx.event.updateMany({
    where: {
      churchId,
      atChurch: true,
      ...publishedEvent,
      endDatetime: { lte: new Date() },
    },
    data: { atChurch: false, addressId: oldAddressId },
  });
}

// The user's account is about to be deleted, and their registrations with it:
// each of those Events has one Attendee fewer, and no longer lists them.
export async function accountDeleted(
  tx: Db,
  userId: string
): Promise<AfterCommit> {
  const attended = await tx.eventAttendee.findMany({
    where: { userId },
    select: { eventId: true },
  });
  return () =>
    attended.forEach(({ eventId }) => invalidateAttendance(eventId, userId));
}

// The Series is about to be deleted: its Events stay, as standalone Events in
// the same Church, and its followers hear nothing more about them.
export async function seriesDeleted(
  tx: Db,
  seriesId: string
): Promise<AfterCommit> {
  const events = await tx.event.findMany({
    where: { seriesId },
    select: { id: true, churchId: true },
  });
  if (events.length > 0)
    await cancelManyNotifications(
      {
        type: NotificationType.NEW_SERIES_SESSION,
        dedupeKey: events.map((e) => seriesSessionKey(seriesId, e.id)),
      },
      tx
    );
  await tx.event.updateMany({ where: { seriesId }, data: { seriesId: null } });
  // Its followers leave the Audience of every session they had not saved or
  // registered for.
  for (const { id } of events) await syncReminders(tx, id);

  return () =>
    invalidate(
      ...events.map((e) => ({
        id: e.id,
        churchIds: [e.churchId],
        seriesIds: [seriesId],
      }))
    );
}
