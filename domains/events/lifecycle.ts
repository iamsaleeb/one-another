import "server-only";
import { z } from "zod";

import { updateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import { isValidTimeZone } from "@/lib/datetime";
import {
  eventSubject,
  newEventSubject,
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
import {
  reminderKeys,
  syncReminderTriggers,
} from "@/domains/notifications/reminders";
import { trigger, withdraw } from "@/domains/notifications/triggers";
import { categoryChoiceError, getCategory } from "./categories";
import {
  belongsToChurch,
  NOT_THIS_CHURCH,
} from "@/domains/organisers/lib/belongs";
import { todayIn } from "./categories/season";
import { checkDetails, readDetails } from "./categories/details";
import { hasEnded, hasHappened } from "./lib/timing";
import {
  isPubliclyVisible,
  isRemoved,
  REMOVED,
  type RemovableEvent,
} from "./lib/visibility";
import { SERIES_CANCELLED } from "@/domains/series/lib/visibility";
import { lockedQuestionsError, syncEventQuestions } from "./questions/dal";
import { checkAnswers, saveAnswers } from "./questions/responses";
import type { ResponseInput } from "./questions/validations";
import { chosenDays, openDays } from "./registration/rules";
import { createEventSchema, type SaveDraftInput } from "./validations/event";

// The Event lifecycle (see GLOSSARY.md): every change to an Event's state, and
// everything that must follow from it. A change commits together with the
// notifications it records or withdraws and the Creator Grant it gives; the
// pages it made stale are invalidated once it has committed. Callers say what
// happened and never clean up after it.

export type LifecycleError =
  { error: string } | { fieldErrors: Record<string, string[]> };

type Done = Record<string, never>;

// What a change made in its caller's transaction does once that has committed.
export type AfterCommit = () => void;

function failed<T extends object>(
  result: T | LifecycleError
): result is LifecycleError {
  return "error" in result || "fieldErrors" in result;
}

// Fan-out to every follower of a large Series stays inside one transaction.
const TRANSACTION = { timeout: 15_000 };
// How long a published Event must stay as edited before its Audience is told.
const CHANGE_WINDOW_MS = 10 * 60_000;

const IN_THE_PAST = "Date must be in the future";
const END_BEFORE_START = "End must be after the start";
const HAPPENED = "This event has already happened.";
const PUBLISHED_DRAFT = "A published event cannot go back to draft.";
const PUBLISHED_DELETE = "A published event cannot be deleted.";
const DRAFT_CANCEL = "A draft can't be cancelled. Delete it instead.";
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
  isDraft: boolean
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

// What tells whether an Event is removed.
const REMOVABLE = {
  removedAt: true,
  series: { select: { removedAt: true } },
} satisfies Prisma.EventSelect;

// Loads an Event the Ability may act on, telling "missing" apart from
// "forbidden" only after the scoped read has failed. One that was removed can't
// be changed by anyone who runs it.
async function findForAction<S extends Prisma.EventSelect>(
  db: Db,
  ability: AppAbility,
  action: Action,
  id: string,
  select: S
): Promise<Prisma.EventGetPayload<{ select: S }> | { error: string }> {
  const event = await db.event.findFirst({
    where: scopedTo(ability, action, id),
    select: { ...select, ...REMOVABLE },
  });
  if (event)
    return isRemoved(event as unknown as RemovableEvent)
      ? { error: REMOVED }
      : (event as unknown as Prisma.EventGetPayload<{ select: S }>);
  return missingOrForbidden(await db.event.count({ where: { id } }), "Event");
}

// ---------------------------------------------------------------------------
// Consequences

const seriesSessionKey = (seriesId: string, eventId: string) =>
  `${seriesId}:${eventId}`;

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

async function recordNewSession(
  db: Db,
  seriesId: string,
  eventId: string,
  actorId: string | null
) {
  await trigger(db, {
    actorId,
    type: "NEW_SERIES_SESSION",
    key: seriesSessionKey(seriesId, eventId),
    data: { seriesId, eventId },
  });
}

const CHURCH_WINDOW_MS = 2 * 60 * 60_000;
const REGISTRATIONS_WINDOW_MS = 60 * 60_000;

// A newly published Event is news to its Church's followers. Events published
// while the notice is pending join it, so `since` is the first one's time.
async function recordChurchEvent(
  db: Db,
  churchId: string,
  publishedAt: Date,
  actorId: string | null
) {
  await trigger(db, {
    actorId,
    type: "CHURCH_NEW_EVENTS",
    key: `church-new:${churchId}`,
    data: { churchId, since: publishedAt.toISOString() },
    fireAt: new Date(publishedAt.getTime() + CHURCH_WINDOW_MS),
  });
}

const registrationsKey = (eventId: string) => `registrations:${eventId}`;
const changedKey = (eventId: string) => `changed:${eventId}`;
const cancelledKey = (eventId: string) => `cancelled:${eventId}`;

// Tells those who run the Event who has registered, an hour after the first of
// them. Returns when this one joined, taken after trigger() and not left to the
// column's default (the transaction's start), so it is never before the
// window's `since`. lockEvent serialises concurrent joins; the trigger's row
// lock orders a join against a fan-out. No actorId: a runner who joins is
// still told of the others (see the type's recipients).
async function recordRegistration(db: Db, eventId: string): Promise<Date> {
  const since = new Date();
  await trigger(db, {
    type: "EVENT_REGISTRATIONS",
    key: registrationsKey(eventId),
    data: { eventId, since: since.toISOString() },
    fireAt: new Date(since.getTime() + REGISTRATIONS_WINDOW_MS),
  });
  return new Date();
}

async function recordCancellation(
  db: Db,
  eventId: string,
  actorId: string | null
) {
  await trigger(db, {
    actorId,
    type: "EVENT_CANCELLED",
    key: cancelledKey(eventId),
    data: { eventId },
  });
}

async function withdrawCancelledNotice(db: Db, eventId: string) {
  await withdraw(db, {
    type: "EVENT_CANCELLED",
    key: cancelledKey(eventId),
  });
}

const backOnKey = (eventId: string) => `back-on:${eventId}`;

// Whether the Audience has been told of the cancellation that still stands.
// Locked, so a fan-out under way is waited for. The lock must not filter on
// fired_at: until that fan-out commits, the row still reads as unfired, so it
// would be skipped without waiting.
async function cancellationSent(db: Db, eventId: string): Promise<boolean> {
  const [notice] = await db.$queryRaw<
    Array<{ firedAt: Date | null; withdrawnAt: Date | null }>
  >`
    SELECT fired_at AS "firedAt", withdrawn_at AS "withdrawnAt"
    FROM notification_triggers
    WHERE type = 'EVENT_CANCELLED' AND key = ${cancelledKey(eventId)}
    FOR UPDATE`;
  return !!notice?.firedAt && !notice.withdrawnAt;
}

// The fields a published Event's Audience hears about when they change.
const WHEN_AND_WHERE = {
  datetime: true,
  endDatetime: true,
  timezone: true,
  location: true,
} satisfies Prisma.EventSelect;

type WhenAndWhere = Prisma.EventGetPayload<{ select: typeof WHEN_AND_WHERE }>;

const asTold = (e: WhenAndWhere) => ({
  datetime: e.datetime?.toISOString() ?? null,
  endDatetime: e.endDatetime?.toISOString() ?? null,
  timezone: e.timezone,
  location: e.location,
});

// Batched: saves close together become one notice, which compares what the
// Event says by then with how it stood before the first of them.
async function recordChange(
  db: Db,
  eventId: string,
  before: WhenAndWhere,
  after: WhenAndWhere,
  actorId: string | null
) {
  const was = asTold(before);
  if (JSON.stringify(was) === JSON.stringify(asTold(after))) return;
  await trigger(db, {
    actorId,
    type: "EVENT_CHANGED",
    key: changedKey(eventId),
    data: { eventId, before: was },
    fireAt: new Date(Date.now() + CHANGE_WINDOW_MS),
  });
}

const SAVED_NUDGE_LEAD_MS = 24 * 60 * 60_000;
const savedNudgeKey = (eventId: string) => `saved-nudge:${eventId}`;

// Keeps the day-before nudge to savers who haven't registered matching a
// published Event after any change to it. As with reminders, one sent for this
// start is never repeated, and one due for it is left to go out.
async function syncSavedNudge(db: Db, eventId: string) {
  const type = "NUDGE_SAVED_NOT_JOINED";
  const key = savedNudgeKey(eventId);
  const event = await db.event.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      datetime: true,
      cancelledAt: true,
      requiresRegistration: true,
      ...REMOVABLE,
    },
  });
  if (
    !event.datetime ||
    event.cancelledAt ||
    isRemoved(event) ||
    !event.requiresRegistration
  )
    return withdraw(db, { type, key });

  const eventDatetime = event.datetime.toISOString();
  const fireAt = new Date(event.datetime.getTime() - SAVED_NUDGE_LEAD_MS);
  const ahead = fireAt > new Date();
  const row = await db.notificationTrigger.findUnique({
    where: { type_key: { type, key } },
    select: { data: true, firedAt: true, withdrawnAt: true },
  });
  const sameStart =
    (row?.data as { eventDatetime?: string } | undefined)?.eventDatetime ===
    eventDatetime;
  if (sameStart && (row?.firedAt || (!ahead && !row?.withdrawnAt))) return;

  if (!ahead) return withdraw(db, { type, key });
  await trigger(db, {
    type,
    key,
    data: { eventId, eventDatetime },
    fireAt,
  });
}

const removedKey = (eventId: string) => `removed:EVENT:${eventId}`;

interface Session { id: string; seriesId: string | null }

// These Events are not going ahead, so nothing that says they are goes out.
async function withdrawGoingAhead(db: Db, events: Session[]) {
  const ids = events.map((e) => e.id);
  const unsaid: Array<Parameters<typeof withdraw>[1]> = [
    { type: "EVENT_REMINDER", key: ids.flatMap(reminderKeys) },
    { type: "NUDGE_SAVED_NOT_JOINED", key: ids.map(savedNudgeKey) },
    { type: "EVENT_BACK_ON", key: ids.map(backOnKey) },
    {
      type: "NEW_SERIES_SESSION",
      key: events.flatMap(({ id, seriesId }) =>
        seriesId ? [seriesSessionKey(seriesId, id)] : []
      ),
    },
  ];
  for (const notice of unsaid) await withdraw(db, notice);
}

// These Events have been removed: nothing still to be said about them is. Only
// a cancellation is left to go out, as that is how an Audience is told (see
// Removed in GLOSSARY.md).
async function silence(db: Db, events: Session[]) {
  const ids = events.map((e) => e.id);
  await withdrawGoingAhead(db, events);
  await withdraw(db, { type: "EVENT_CHANGED", key: ids.map(changedKey) });
  await withdraw(db, {
    type: "EVENT_REGISTRATIONS",
    key: ids.map(registrationsKey),
  });
}

const DRAFT_NUDGE_QUIET_MS = 3 * 24 * 60 * 60_000;
const draftNudgeKey = (eventId: string) => `draft-nudge:${eventId}`;
const HOUR_MS = 60 * 60_000;

// Every save of a draft pushes its nudge back, so it fires once the draft has
// been left alone. Rounded up to the hour: auto-save calls this at every pause
// in typing, and an unmoved fireAt keeps the queue message already standing.
// No actorId: the nudge is for the one who saves.
async function recordDraftSave(db: Db, eventId: string) {
  await trigger(db, {
    type: "NUDGE_DRAFT_UNPUBLISHED",
    key: draftNudgeKey(eventId),
    data: { eventId },
    fireAt: new Date(
      Math.ceil((Date.now() + DRAFT_NUDGE_QUIET_MS) / HOUR_MS) * HOUR_MS
    ),
  });
}

async function withdrawDraftNudge(db: Db, eventId: string) {
  await withdraw(db, {
    type: "NUDGE_DRAFT_UNPUBLISHED",
    key: draftNudgeKey(eventId),
  });
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale extends Pick<Home, "churchId" | "seriesId"> {
  id: string;
  // Still a draft once the change commits.
  isDraft?: boolean;
  // The Event joined or left the public Church lists.
  listsChanged?: boolean;
  // It was removed or restored.
  removalChanged?: boolean;
}

function invalidate(...events: Stale[]) {
  const tags = new Set<string>();
  for (const event of events) {
    const { id, churchId, seriesId, isDraft } = event;
    tags.add(`event-${id}`);
    tags.add(`event-questions-${id}`);
    // Public pages show published Events only, and drafts auto-save as they
    // are typed, so a draft leaves those pages cached.
    if (isDraft) continue;

    tags.add("events-list");
    tags.add(`church-${churchId}`);
    if (event.listsChanged || event.removalChanged) tags.add("churches");
    if (event.removalChanged) tags.add("sitemap");
    if (seriesId) tags.add("series").add(`series-${seriesId}`);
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
        todayIn(new Date(), input.timezone)
      );
      if (closed) return closed;
      const n = await normalise(tx, input, isDraft);
      if (failed(n)) return n;
      const { churchId, organiserId, seriesId } = n;
      if (
        !ability.can(
          "create",
          newEventSubject({ churchId, organiserId, seriesId })
        )
      )
        return { error: "Unauthorised." };
      const seriesError = await lockSeriesOpen(tx, seriesId);
      if (seriesError) return { error: seriesError };

      const publishedAt = isDraft ? null : new Date();
      const { id } = await tx.event.create({
        data: {
          ...n.fields,
          isDraft,
          publishedAt,
          churchId,
          organiserId,
          seriesId,
          createdById: userId,
        },
        select: { id: true },
      });
      if (n.fields.requiresRegistration && input.questions?.length)
        await syncEventQuestions(id, input.questions, userId, tx);
      await grantCreator(
        tx,
        ability,
        userId,
        { type: "EVENT", id },
        { churchId, organiserId, seriesId }
      );
      if (publishedAt) {
        await syncReminderTriggers(tx, id);
        await syncSavedNudge(tx, id);
        if (seriesId) await recordNewSession(tx, seriesId, id, userId);
        await recordChurchEvent(tx, churchId, publishedAt, userId);
      } else {
        await recordDraftSave(tx, id);
      }
      return { id, churchId, organiserId, seriesId };
    },
    TRANSACTION
  );
  if (failed(result)) return result;

  invalidate({ ...result, isDraft, listsChanged: !isDraft });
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
      const seriesError = await lockSeriesThenEvent(tx, id);
      const existing = await findForAction(tx, ability, "update", id, {
        churchId: true,
        organiserId: true,
        isDraft: true,
        seriesId: true,
        category: true,
        categoryDetails: true,
        requiresRegistration: true,
        cancelledAt: true,
        ...WHEN_AND_WHERE,
      });
      if ("error" in existing) return existing;

      // An Event that has happened is read-only (see GLOSSARY.md).
      if (hasHappened(existing)) return { error: HAPPENED };
      if (!existing.isDraft && input.isDraft) return { error: PUBLISHED_DRAFT };
      if (existing.isDraft && input.isDraft === false) {
        if (existing.cancelledAt) return { error: CANCELLED };
        if (seriesError) return { error: seriesError };
      }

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
        todayIn(new Date(), input.timezone)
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
        isDraft
      );
      if (failed(n)) return n;
      const { churchId, organiserId, seriesId } = n;

      const moved =
        churchId !== existing.churchId || organiserId !== existing.organiserId;
      // Moving a draft takes it from whoever runs it where it is, and makes
      // the mover its Manager there (the Creator Grant). So only those who
      // already run it (may choose its people) may move it: an Editor edits
      // it where it is.
      if (
        moved &&
        (!ability.can("manage_people", eventSubject({ ...existing, id })) ||
          !ability.can(
            "create",
            newEventSubject({ churchId, organiserId, seriesId })
          ))
      )
        return { error: "Unauthorised." };

      if (
        publishing &&
        !ability.can("publish", eventSubject({ ...existing, id }))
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
      // The zone is the browser's that saves. It says where the times were
      // entered, so it stays when they do: a new title typed while travelling
      // must not tell everyone going a new time.
      const at = (date?: Date | string | null) =>
        date ? new Date(date).getTime() : null;
      if (
        existing.timezone &&
        at(fields.datetime) === at(existing.datetime) &&
        at(fields.endDatetime) === at(existing.endDatetime)
      )
        fields.timezone = existing.timezone;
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
      const publishedAt = publishing ? new Date() : undefined;
      const saved = await tx.event.update({
        where: scopedTo(ability, "update", id),
        data: {
          ...fields,
          ...(keepDetails ? {} : { categoryDetails }),
          isDraft,
          publishedAt,
          churchId,
          organiserId,
          seriesId,
        },
        select: WHEN_AND_WHERE,
      });
      // As if created there: the mover keeps editing it.
      if (moved)
        await grantCreator(
          tx,
          ability,
          userId,
          { type: "EVENT", id },
          { churchId, organiserId, seriesId }
        );

      // With registration turned off the Event has no Attendees. Each one
      // keeps hearing about it as a user who saved it.
      if (existing.requiresRegistration && !requiresRegistration)
        await registrationsBecomeSaves(tx, id);
      // After that, as the answers that lock questions go with the Attendees.
      if (questions !== undefined)
        await syncEventQuestions(id, questions, userId, tx);

      await syncReminderTriggers(tx, id);
      if (isDraft) await recordDraftSave(tx, id);
      else await syncSavedNudge(tx, id);
      if (publishing) await withdrawDraftNudge(tx, id);

      // A draft has nobody to tell, and a cancelled Event isn't happening.
      if (!existing.isDraft && !existing.cancelledAt)
        await recordChange(tx, id, existing, saved, userId);

      // A session that just became public is news to its Series' followers.
      if (publishing && seriesId)
        await recordNewSession(tx, seriesId, id, userId);
      if (publishedAt)
        await recordChurchEvent(tx, churchId, publishedAt, userId);

      return { id, churchId, seriesId, isDraft, listsChanged: publishing };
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
  const { ability, userId } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Stale> => {
      await lockEvent(tx, id);
      const event = await findForAction(tx, ability, "cancel", id, {
        churchId: true,
        seriesId: true,
        isDraft: true,
        datetime: true,
        cancelledAt: true,
      });
      if ("error" in event) return event;
      // Nobody has heard of a draft, so there is nothing to call off.
      if (event.isDraft) return { error: DRAFT_CANCEL };
      if (hasHappened(event)) return { error: HAPPENED };
      const { cancelledAt, ...home } = event;

      // Already cancelled: its Audience has heard. Only the reason changes.
      if (cancelledAt) {
        await tx.event.update({
          where: scopedTo(ability, "cancel", id),
          data: { cancellationReason: reason },
        });
        return { id, ...home };
      }

      await tx.event.update({
        where: scopedTo(ability, "cancel", id),
        data: { cancelledAt: new Date(), cancellationReason: reason },
      });
      await syncReminderTriggers(tx, id);
      await syncSavedNudge(tx, id);
      // Uncancelling does not send it again: "new session" would be stale.
      if (event.seriesId)
        await withdraw(tx, {
          type: "NEW_SERIES_SESSION",
          key: seriesSessionKey(event.seriesId, id),
        });
      // Cancelled again before "back on" went out: only the cancellation is said.
      await withdraw(tx, { type: "EVENT_BACK_ON", key: backOnKey(id) });
      await recordCancellation(tx, id, userId);

      return { id, ...home };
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
  const { ability, userId } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<{ error: string } | Stale> => {
      const seriesError = await lockSeriesThenEvent(tx, id);
      const event = await findForAction(tx, ability, "cancel", id, {
        churchId: true,
        seriesId: true,
        isDraft: true,
        datetime: true,
      });
      if ("error" in event) return event;
      if (hasHappened(event)) return { error: HAPPENED };
      // A session of a cancelled Series comes back only with it.
      if (seriesError) return { error: seriesError };

      await tx.event.update({
        where: scopedTo(ability, "cancel", id),
        data: { cancelledAt: null, cancellationReason: null },
      });
      await syncReminderTriggers(tx, id);
      if (!event.isDraft) await syncSavedNudge(tx, id);
      // Withdrawing an unsent cancellation says enough; one already sent needs
      // taking back.
      const sent = await cancellationSent(tx, id);
      await withdrawCancelledNotice(tx, id);
      if (sent)
        await trigger(tx, {
          actorId: userId,
          type: "EVENT_BACK_ON",
          key: backOnKey(id),
          data: { eventId: id },
        });

      return { id, ...event };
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
      await lockEvent(tx, id);
      const event = await findForAction(tx, ability, "delete", id, {
        churchId: true,
        seriesId: true,
        isDraft: true,
      });
      if ("error" in event) return event;
      // Only a draft is deleted (see Published in GLOSSARY.md). No one can
      // have attended it or heard about it, so only its nudge goes.
      if (!event.isDraft) return { error: PUBLISHED_DELETE };

      await tx.event.delete({ where: scopedTo(ability, "delete", id) });
      await withdrawDraftNudge(tx, id);

      return { id, ...event };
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
// change too: the Event's pages follow it. Reminders need nothing: each finds
// its Audience as it fires. Each runs under a lock on the Event row, so it
// sees the Event as a concurrent cancel or save leaves it, and capacity is
// counted with no other join in flight. Neither needs a Grant, only a
// signed-in user.

export interface Registration {
  selectedDays?: string[];
  responses?: ResponseInput[];
}

const SIGNED_OUT = "You must be signed in.";
const CANCELLED = "This event has been cancelled.";
const ENDED = "This event has ended.";
const FULLY_BOOKED = "Sorry, this event is fully booked.";
const NO_REGISTRATION = "This event doesn't take registrations.";

// Taken before reading an Event to change it, so the read sees what a
// concurrent save or publish committed.
async function lockEvent(tx: Db, id: string) {
  await tx.$queryRaw`SELECT 1 FROM events WHERE id = ${id} FOR UPDATE`;
}

// Why a Series takes no new session, if it doesn't. Read under a lock, so a
// session never goes public in a Series while it is being removed or
// cancelled.
async function lockSeriesOpen(
  tx: Db,
  id: string | null
): Promise<string | null> {
  if (!id) return null;
  const [series] = await tx.$queryRaw<
    Array<{ removedAt: Date | null; cancelledAt: Date | null }>
  >`
    SELECT removed_at AS "removedAt", cancelled_at AS "cancelledAt"
    FROM series WHERE id = ${id} FOR SHARE`;
  if (series?.removedAt) return REMOVED;
  return series?.cancelledAt ? SERIES_CANCELLED : null;
}

// Locks an Event for a change its Series may refuse, and says why it does. The
// Series comes first, as when a whole Series changes: the other way round, the
// two could wait on each other for ever. Reading which Series beforehand is
// safe, as an Event's never changes.
async function lockSeriesThenEvent(tx: Db, id: string): Promise<string | null> {
  const event = await tx.event.findUnique({
    where: { id },
    select: { seriesId: true },
  });
  const refusal = await lockSeriesOpen(tx, event?.seriesId ?? null);
  await lockEvent(tx, id);
  return refusal;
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
          removedAt: true,
          series: { select: { removedAt: true } },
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
            data: {
              eventId: id,
              userId,
              ...details,
              createdAt: await recordRegistration(tx, id),
            },
            select: { id: true },
          });
      await saveAnswers(tx, attendee.id, answers);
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
        select: {
          isDraft: true,
          removedAt: true,
          series: { select: { removedAt: true } },
        },
      });
      if (!event || !isPubliclyVisible(event))
        return { error: "Event not found." };

      await tx.savedEvent.createMany({
        data: [{ eventId: id, userId }],
        skipDuplicates: true,
      });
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
  });

  invalidateSaved(id, userId);
  return {};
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

  return () => invalidate(...events);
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

// The Series is about to be deleted. It has only drafts, which nobody can have
// attended or heard about: they go with it.
export async function draftsDeleted(
  tx: Db,
  seriesId: string
): Promise<AfterCommit> {
  await lockSessions(tx, seriesId);
  const drafts = await tx.event.findMany({
    where: { seriesId, isDraft: true },
    select: { id: true, churchId: true, seriesId: true, isDraft: true },
  });
  await tx.event.deleteMany({ where: { seriesId, isDraft: true } });
  await withdraw(tx, {
    type: "NUDGE_DRAFT_UNPUBLISHED",
    key: drafts.map((e) => draftNudgeKey(e.id)),
  });
  return () => invalidate(...drafts);
}

// In id order, so two changes to a whole Series can't wait on each other.
async function lockSessions(tx: Db, seriesId: string) {
  await tx.$queryRaw`
    SELECT 1 FROM events WHERE series_id = ${seriesId}
    ORDER BY id FOR UPDATE`;
}

// The sessions a Series took with it when it was cancelled. They were given
// the Series' own cancelledAt, to the millisecond; one cancelled by itself has
// another time, since a cancelled Event keeps the time it was first given.
const cancelledWithSeries = (seriesId: string, cancelledAt: Date) =>
  ({ seriesId, cancelledAt }) satisfies Prisma.EventWhereInput;

export interface SessionsChanged {
  // Those with an Audience to tell: a removed session's isn't told.
  sessionIds: string[];
  afterCommit: AfterCommit;
}

// Changes the given sessions that haven't happened yet; the rest stay.
async function changeSessions(
  tx: Db,
  seriesId: string,
  which: Prisma.EventWhereInput,
  data: { cancelledAt: Date | null; cancellationReason: string | null }
) {
  await lockSessions(tx, seriesId);
  const sessions = (
    await tx.event.findMany({
      where: { ...which, seriesId, isDraft: false },
      select: {
        id: true,
        churchId: true,
        seriesId: true,
        isDraft: true,
        datetime: true,
        removedAt: true,
      },
    })
  ).filter((e) => !hasHappened(e));
  await tx.event.updateMany({
    where: { id: { in: sessions.map((e) => e.id) } },
    data,
  });
  return {
    sessions,
    sessionIds: sessions.filter((e) => !e.removedAt).map((e) => e.id),
    afterCommit: () => invalidate(...sessions),
  };
}

// The Series has just been cancelled, and its upcoming sessions with it. Who
// is told is the Series' to say, once for all of them.
export async function sessionsCancelled(
  tx: Db,
  seriesId: string,
  { at, reason }: { at: Date; reason: string }
): Promise<SessionsChanged> {
  const { sessions, ...changed } = await changeSessions(
    tx,
    seriesId,
    { cancelledAt: null },
    { cancelledAt: at, cancellationReason: reason }
  );
  await withdrawGoingAhead(tx, sessions);
  return changed;
}

// The Series is back on, and with it the sessions it took along.
export async function sessionsBackOn(
  tx: Db,
  seriesId: string,
  cancelledAt: Date
): Promise<SessionsChanged> {
  const { sessions, ...changed } = await changeSessions(
    tx,
    seriesId,
    cancelledWithSeries(seriesId, cancelledAt),
    { cancelledAt: null, cancellationReason: null }
  );
  for (const { id } of sessions) {
    await syncReminderTriggers(tx, id);
    await syncSavedNudge(tx, id);
  }
  return changed;
}

// ---------------------------------------------------------------------------
// Removing and restoring (see Removed in GLOSSARY.md)
//
// Trusted: moderation has already checked that a platform admin is acting.
// Each takes its transaction, as the reports it answers change with it, and
// returns what to do once that commits.

export interface Removal {
  reason: string;
  byId: string;
}

export const ALREADY_REMOVED = "This has already been removed.";
export const NOT_REMOVED = "This hasn't been removed.";

// Loads a published Event under its lock.
async function lockPublished(tx: Db, id: string) {
  await lockEvent(tx, id);
  const event = await tx.event.findUnique({
    where: { id },
    select: { churchId: true, seriesId: true, isDraft: true, removedAt: true },
  });
  return event && !event.isDraft ? event : null;
}

export async function removeEvent(
  tx: Db,
  id: string,
  { reason, byId }: Removal
): Promise<{ error: string } | AfterCommit> {
  const event = await lockPublished(tx, id);
  if (!event) return { error: "Event not found." };
  if (event.removedAt) return { error: ALREADY_REMOVED };

  await tx.event.update({
    where: { id },
    data: { removedAt: new Date(), removedById: byId, removalReason: reason },
  });
  await silence(tx, [{ id, seriesId: event.seriesId }]);
  await trigger(tx, {
    actorId: byId,
    type: "CONTENT_REMOVED",
    key: removedKey(id),
    data: { type: "EVENT", id },
  });
  return () => invalidate({ id, ...event, removalChanged: true });
}

// Its reminders still to come go out after all. Nothing else is said again.
export async function restoreEvent(
  tx: Db,
  id: string
): Promise<{ error: string } | AfterCommit> {
  const event = await lockPublished(tx, id);
  if (!event) return { error: "Event not found." };
  if (!event.removedAt) return { error: NOT_REMOVED };

  await tx.event.update({
    where: { id },
    data: { removedAt: null, removedById: null, removalReason: null },
  });
  await syncReminderTriggers(tx, id);
  await syncSavedNudge(tx, id);
  await withdraw(tx, { type: "CONTENT_REMOVED", key: removedKey(id) });
  return () => invalidate({ id, ...event, removalChanged: true });
}

const publishedSessions = (tx: Db, seriesId: string) =>
  tx.event.findMany({
    where: { seriesId, isDraft: false },
    select: {
      id: true,
      churchId: true,
      seriesId: true,
      isDraft: true,
      datetime: true,
    },
  });

// The Series has just been removed, and its sessions with it.
export async function sessionsRemoved(
  tx: Db,
  seriesId: string
): Promise<AfterCommit> {
  const events = await publishedSessions(tx, seriesId);
  await silence(tx, events);
  return () =>
    invalidate(...events.map((e) => ({ ...e, removalChanged: true })));
}

// The Series has just been restored, and with it every session not removed for
// itself.
export async function sessionsRestored(
  tx: Db,
  seriesId: string
): Promise<AfterCommit> {
  const events = await publishedSessions(tx, seriesId);
  for (const event of events) {
    if (hasHappened(event)) continue;
    await syncReminderTriggers(tx, event.id);
    await syncSavedNudge(tx, event.id);
  }
  return () =>
    invalidate(...events.map((e) => ({ ...e, removalChanged: true })));
}
