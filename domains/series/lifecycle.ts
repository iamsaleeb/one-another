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
  seriesDeleted,
  seriesFollowChanged,
  type LifecycleError,
} from "@/domains/events/lifecycle";
import { categoryChoiceError } from "@/domains/events/categories";
import { monthDayIn } from "@/domains/events/categories/season";
import {
  belongsToChurch,
  NOT_THIS_CHURCH,
} from "@/domains/organisers/lib/belongs";
import { checkPlace } from "@/domains/locations/dal/check-place";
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

// A follow re-syncs a reminder for each session still to come.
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

interface ForAction {
  churchId: string;
  category: string;
  atChurch: boolean;
  addressId: string | null;
}

// Loads a Series the Ability may act on, telling "missing" apart from
// "forbidden" only after the scoped read has failed.
async function findForAction(
  db: Db,
  ability: AppAbility,
  action: Action,
  id: string
): Promise<ForAction | { error: string }> {
  const series = await db.series.findFirst({
    where: scopedTo(ability, action, id),
    select: {
      churchId: true,
      category: true,
      atChurch: true,
      addressId: true,
    },
  });
  if (series) return series;
  return missingOrForbidden(await db.series.count({ where: { id } }), "Series");
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale {
  id: string;
  churchIds: string[];
  // The Series joined or left the public lists.
  listsChanged?: boolean;
}

function invalidate({ id, churchIds, listsChanged }: Stale) {
  const tags = new Set(["series", `series-${id}`]);
  if (listsChanged) {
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
    location: location || null,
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
    monthDayIn(new Date(), input.timezone)
  );
  if (closed) return closed;

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | { id: string }> => {
      if (organiserId && !(await belongsToChurch(tx, organiserId, churchId)))
        return { fieldErrors: { organiserId: [NOT_THIS_CHURCH] } };
      const place = await checkPlace(tx, input, churchId, { complete: true });
      if ("fieldErrors" in place) return place;
      return tx.series.create({
        data: {
          ...fields(input),
          ...place,
          churchId,
          organiserId,
          createdById: userId,
        },
        select: { id: true },
      });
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

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | ForAction> => {
      const existing = await findForAction(tx, ability, "update", id);
      if ("error" in existing) return existing;
      // Keeping its Category is always allowed; changing to one needs it open.
      const closed = categoryChoiceError(
        { category: input.category, previous: existing.category },
        monthDayIn(new Date(), input.timezone)
      );
      if (closed) return closed;
      const place = await checkPlace(tx, input, existing.churchId, {
        complete: true,
        was: existing,
      });
      if ("fieldErrors" in place) return place;

      await tx.series.update({
        where: scopedTo(ability, "update", id),
        data: { ...fields(input), ...place },
      });
      return existing;
    }
  );
  if (failed(result)) return result;

  invalidate({ id, churchIds: [result.churchId] });
  return {};
}

// Its Events stay, as standalone Events in the same Church.
export async function deleteSeries(
  id: string,
  opts?: WriteOptions
): Promise<{ error: string } | Done> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(async (tx) => {
    const series = await findForAction(tx, ability, "delete", id);
    if ("error" in series) return series;

    const afterCommit = await seriesDeleted(tx, id);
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

  try {
    // Following puts the user in the Audience of every session to come.
    await prisma.$transaction(async (tx) => {
      await tx.seriesFollower.createMany({
        data: [{ seriesId, userId }],
        skipDuplicates: true,
      });
      await seriesFollowChanged(tx, seriesId, userId);
    }, TRANSACTION);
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

  await prisma.$transaction(async (tx) => {
    await tx.seriesFollower.deleteMany({ where: { seriesId, userId } });
    await seriesFollowChanged(tx, seriesId, userId);
  }, TRANSACTION);

  invalidateFollowing(seriesId, userId);
  return {};
}
