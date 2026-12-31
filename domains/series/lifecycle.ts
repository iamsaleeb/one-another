import "server-only";

import { updateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import {
  seriesSubject,
  type Action,
  type AppAbility,
} from "@/domains/roles/lib/ability";
import {
  missingOrForbidden,
  resolveWrite,
  scopedTo as scopedToType,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import {
  ALREADY_REMOVED,
  draftsDeleted,
  NOT_REMOVED,
  sessionsBackOn,
  sessionsCancelled,
  sessionsRemoved,
  sessionsRestored,
  type AfterCommit,
  type LifecycleError,
  type Removal,
} from "@/domains/events/lifecycle";
import { REMOVED } from "@/domains/events/lib/visibility";
import { SERIES_CANCELLED } from "./lib/visibility";
import { trigger, wasSent, withdraw } from "@/domains/notifications/triggers";
import { grantCreator } from "@/domains/roles/access";
import { categoryChoiceError } from "@/domains/events/categories";
import { todayIn } from "@/domains/events/categories/season";
import {
  belongsToChurch,
  NOT_THIS_CHURCH,
} from "@/domains/organisers/lib/belongs";
import type {
  CreateSeriesInput,
  UpdateSeriesInput,
} from "./validations/series";

// The Series lifecycle (see GLOSSARY.md): every change to a Series, and
// everything that must follow from it. A change commits together with what it
// does to the Series' Events; the pages it made stale are invalidated once it
// has committed. Callers say what happened and never clean up after it.

type Done = Record<string, never>;

const SIGNED_OUT = "You must be signed in.";
const NOT_CANCELLED = "This series isn't cancelled.";
const HAS_SESSIONS =
  "This series has published sessions, so it can't be deleted. Cancel it instead.";

// Cancelling or bringing back changes every session, however many.
const TRANSACTION = { timeout: 15_000 };

function failed<T extends object>(
  result: T | LifecycleError
): result is LifecycleError {
  return "error" in result || "fieldErrors" in result;
}

// ---------------------------------------------------------------------------
// Permission-scoped reads

function scopedTo(ability: AppAbility, action: Action, id: string) {
  return scopedToType(ability, action, "Series", id);
}

// Loads a Series the Ability may act on, telling "missing" apart from
// "forbidden" only after the scoped read has failed. One that was removed can't
// be changed by anyone who runs it.
async function findForAction(
  db: Db,
  ability: AppAbility,
  action: Action,
  id: string
): Promise<
  | { churchId: string; category: string; cancelledAt: Date | null }
  | { error: string }
> {
  const series = await db.series.findFirst({
    where: scopedTo(ability, action, id),
    select: {
      churchId: true,
      category: true,
      cancelledAt: true,
      removedAt: true,
    },
  });
  if (series?.removedAt) return { error: REMOVED };
  if (series) return series;
  return missingOrForbidden(await db.series.count({ where: { id } }), "Series");
}

// Taken before reading a Series to change it, so the read sees a removal that
// or cancellation that was under way.
async function lockSeries(tx: Db, id: string) {
  await tx.$queryRaw`SELECT 1 FROM series WHERE id = ${id} FOR UPDATE`;
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale {
  id: string;
  churchIds: string[];
  // The Series joined or left the public lists.
  listsChanged?: boolean;
  // It was taken out of them, or put back: removed or cancelled, or no longer.
  takenOut?: boolean;
}

function invalidate({ id, churchIds, listsChanged, takenOut }: Stale) {
  const tags = new Set(["series", `series-${id}`]);
  if (takenOut) tags.add("sitemap");
  if (listsChanged || takenOut) {
    tags.add("events-list");
    tags.add("churches");
  }
  churchIds.forEach((c) => tags.add(`church-${c}`));
  tags.forEach((tag) => updateTag(tag));
}

// Follow state is not part of the Series lists, so those stay fresh.
function invalidateFollowing(seriesId: string, userId: string) {
  updateTag(`series-${seriesId}`);
  updateTag(`user-follow-series-${userId}-${seriesId}`);
  // Following saves every session, so the user's Event list changes too.
  updateTag(`user-events-${userId}`);
}

// ---------------------------------------------------------------------------
// Transitions

function fields(input: UpdateSeriesInput) {
  const { name, description, cadence, location, category, photoUrl } = input;
  return {
    name,
    description,
    cadence,
    location,
    category,
    photoUrl: photoUrl ?? null,
  };
}

export async function createSeries(
  input: CreateSeriesInput,
  opts?: WriteOptions
): Promise<LifecycleError | { id: string }> {
  const { ability, userId } = await resolveWrite(opts);
  const { churchId } = input;
  const organiserId = input.organiserId || null;
  if (!ability.can("create", seriesSubject({ churchId, organiserId })))
    return { error: "Unauthorised." };
  // A Category must be open to be chosen (see Season in GLOSSARY.md).
  const closed = categoryChoiceError(
    { category: input.category },
    todayIn(new Date(), input.timezone)
  );
  if (closed) return closed;

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | { id: string }> => {
      if (organiserId && !(await belongsToChurch(tx, organiserId, churchId)))
        return { fieldErrors: { organiserId: [NOT_THIS_CHURCH] } };
      const { id } = await tx.series.create({
        data: { ...fields(input), churchId, organiserId, createdById: userId },
        select: { id: true },
      });
      await grantCreator(
        tx,
        ability,
        userId,
        { type: "SERIES", id },
        { churchId, organiserId }
      );
      return { id };
    }
  );
  if (!("id" in result)) return result;

  invalidate({ id: result.id, churchIds: [churchId], listsChanged: true });
  return result;
}

// The Organiser is about to be deleted: its Series stay, hosted by the
// Church itself. Their followers and sessions don't change.
export async function organiserDeleted(
  tx: Db,
  organiserId: string
): Promise<() => void> {
  const series = await tx.series.findMany({
    where: { organiserId },
    select: { id: true, churchId: true },
  });
  await tx.series.updateMany({
    where: { organiserId },
    data: { organiserId: null },
  });
  return () =>
    series.forEach((s) => invalidate({ id: s.id, churchIds: [s.churchId] }));
}

// Every save of a Series' form. A Series stays in the Church and with the
// Organiser it was created with, so a save never moves it or its Events.
export async function saveSeries(
  id: string,
  input: UpdateSeriesInput,
  opts?: WriteOptions
): Promise<LifecycleError | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    await lockSeries(tx, id);
    const existing = await findForAction(tx, ability, "update", id);
    if ("error" in existing) return existing;
    if (existing.cancelledAt) return { error: SERIES_CANCELLED };
    // Keeping its Category is always allowed; changing to one needs it open.
    const closed = categoryChoiceError(
      { category: input.category, previous: existing.category },
      todayIn(new Date(), input.timezone)
    );
    if (closed) return closed;

    await tx.series.update({
      where: scopedTo(ability, "update", id),
      data: fields(input),
    });
    return existing;
  });
  if (failed(result)) return result;

  invalidate({ id, churchIds: [result.churchId] });
  return {};
}

const cancelledNotice = (seriesId: string) =>
  ({ type: "SERIES_CANCELLED", key: `series-cancelled:${seriesId}` }) as const;
const backOnNotice = (seriesId: string) =>
  ({ type: "SERIES_BACK_ON", key: `series-back-on:${seriesId}` }) as const;

// Calls a Series off, with its upcoming sessions (see Cancelled Series in
// GLOSSARY.md). One that is Live carries on.
export async function cancelSeries(
  id: string,
  reason: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability, userId } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    await lockSeries(tx, id);
    const series = await findForAction(tx, ability, "cancel", id);
    if ("error" in series) return series;
    if (series.cancelledAt) return { error: SERIES_CANCELLED };

    const at = new Date();
    await tx.series.update({
      where: scopedTo(ability, "cancel", id),
      data: { cancelledAt: at, cancellationReason: reason },
    });
    const { sessionIds, afterCommit } = await sessionsCancelled(tx, id, {
      at,
      reason,
    });
    // Cancelled again before "back on" went out: only the cancellation is said.
    await withdraw(tx, backOnNotice(id));
    await trigger(tx, {
      ...cancelledNotice(id),
      actorId: userId,
      data: { seriesId: id, sessionIds },
    });
    return { churchId: series.churchId, afterCommit };
  }, TRANSACTION);
  if ("error" in result) return result;

  result.afterCommit();
  invalidate({ id, churchIds: [result.churchId], takenOut: true });
  return {};
}

// Brings back a cancelled Series, and the sessions cancelled with it that
// haven't started since.
export async function uncancelSeries(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability, userId } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    await lockSeries(tx, id);
    const series = await findForAction(tx, ability, "cancel", id);
    if ("error" in series) return series;
    if (!series.cancelledAt) return { error: NOT_CANCELLED };

    await tx.series.update({
      where: scopedTo(ability, "cancel", id),
      data: { cancelledAt: null, cancellationReason: null },
    });
    const { sessionIds, afterCommit } = await sessionsBackOn(
      tx,
      id,
      series.cancelledAt
    );
    // Withdrawing an unsent cancellation says enough; one already sent needs
    // taking back.
    const sent = await wasSent(tx, cancelledNotice(id));
    await withdraw(tx, cancelledNotice(id));
    if (sent)
      await trigger(tx, {
        ...backOnNotice(id),
        actorId: userId,
        data: { seriesId: id, sessionIds },
      });
    return { churchId: series.churchId, afterCommit };
  }, TRANSACTION);
  if ("error" in result) return result;

  result.afterCommit();
  invalidate({ id, churchIds: [result.churchId], takenOut: true });
  return {};
}

// Only a Series that never had a published session is deleted: anyone may have
// joined one, so it is cancelled instead. Its drafts go with it.
export async function deleteSeries(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    await lockSeries(tx, id);
    const series = await findForAction(tx, ability, "delete", id);
    if ("error" in series) return series;

    if (await tx.event.count({ where: { seriesId: id, isDraft: false } }))
      return { error: HAS_SESSIONS };

    const afterCommit = await draftsDeleted(tx, id);
    await tx.series.delete({ where: scopedTo(ability, "delete", id) });
    return { churchId: series.churchId, afterCommit };
  });
  if ("error" in result) return result;

  result.afterCommit();
  invalidate({ id, churchIds: [result.churchId], listsChanged: true });
  return {};
}

// Following again changes nothing.
export async function followSeries(
  seriesId: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  const series = await prisma.series.findUnique({
    where: { id: seriesId },
    select: { removedAt: true, cancelledAt: true },
  });
  if (!series || series.removedAt) return { error: "Series not found." };
  if (series.cancelledAt) return { error: SERIES_CANCELLED };

  try {
    // Following puts the user in the Audience of every session to come.
    await prisma.seriesFollower.createMany({
      data: [{ seriesId, userId }],
      skipDuplicates: true,
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2003"
    )
      return { error: "Series not found." };
    throw err;
  }

  invalidateFollowing(seriesId, userId);
  return {};
}

// Unfollowing a Series the user does not follow changes nothing.
export async function unfollowSeries(
  seriesId: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: SIGNED_OUT };

  await prisma.seriesFollower.deleteMany({ where: { seriesId, userId } });

  invalidateFollowing(seriesId, userId);
  return {};
}

// ---------------------------------------------------------------------------
// Removing and restoring (see Removed in GLOSSARY.md). Trusted, and in the
// caller's transaction, as for an Event.

const removedKey = (seriesId: string) => `removed:SERIES:${seriesId}`;

async function lockForRemoval(tx: Db, id: string) {
  await lockSeries(tx, id);
  return tx.series.findUnique({
    where: { id },
    select: { churchId: true, removedAt: true },
  });
}

// Its sessions go with it, though they keep no mark of their own.
export async function removeSeries(
  tx: Db,
  id: string,
  { reason, byId }: Removal
): Promise<{ error: string } | AfterCommit> {
  const series = await lockForRemoval(tx, id);
  if (!series) return { error: "Series not found." };
  if (series.removedAt) return { error: ALREADY_REMOVED };

  await tx.series.update({
    where: { id },
    data: { removedAt: new Date(), removedById: byId, removalReason: reason },
  });
  const sessionsAfterCommit = await sessionsRemoved(tx, id);
  await trigger(tx, {
    actorId: byId,
    type: "CONTENT_REMOVED",
    key: removedKey(id),
    data: { type: "SERIES", id },
  });
  return () => {
    sessionsAfterCommit();
    invalidate({ id, churchIds: [series.churchId], takenOut: true });
  };
}

export async function restoreSeries(
  tx: Db,
  id: string
): Promise<{ error: string } | AfterCommit> {
  const series = await lockForRemoval(tx, id);
  if (!series) return { error: "Series not found." };
  if (!series.removedAt) return { error: NOT_REMOVED };

  await tx.series.update({
    where: { id },
    data: { removedAt: null, removedById: null, removalReason: null },
  });
  const sessionsAfterCommit = await sessionsRestored(tx, id);
  await withdraw(tx, { type: "CONTENT_REMOVED", key: removedKey(id) });
  return () => {
    sessionsAfterCommit();
    invalidate({ id, churchIds: [series.churchId], takenOut: true });
  };
}
