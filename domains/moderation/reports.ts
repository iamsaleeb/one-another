import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import { trigger } from "@/domains/notifications/triggers";
import { requesterName } from "@/domains/access-requests/lib/labels";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { requestKey, type AccessResource } from "@/domains/roles/lib/roles";
import { subjectOf } from "@/domains/roles/lib/subject";
import { resourceName, roleOn } from "@/domains/roles/reviewers";
import {
  resolveWrite,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import { lockUploads } from "@/domains/upload/lib/delete-uploads";
import { canonicalUploadUrl, uploadUrlOwner } from "@/domains/upload/lib/paths";
import type { ReportSnapshot, ReportTarget } from "./lib/targets";
import type { SubmitReportInput } from "./validations/reports";

// Submitting a Report (see GLOSSARY.md). What platform admins then do with it
// is in review.ts.

const NOT_FOUND = "Not found.";
const TOO_MANY = "You've sent a lot of reports today. Try again tomorrow.";
const DAILY_LIMIT = 20;
const DAY_MS = 24 * 60 * 60_000;

export const reportedKey = ({ type, id }: ReportTarget) =>
  `reported:${type}:${id}`;

// Held for the rest of the transaction by whoever reports a target or acts on
// its reports, one at a time.
export async function lockTarget(tx: Db, target: ReportTarget): Promise<void> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtext(${reportedKey(target)}))`;
}

// Held likewise by one person's reports, so many sent at once are counted one
// after another. Taken before the target's, and never by reviewers, so the two
// can't wait on each other.
async function lockReporter(tx: Db, userId: string): Promise<void> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtext(${`reporter:${userId}`}))`;
}

// The person as those running `seenOn` see them, or null when they aren't
// there or the reporter may not look: among its people and those asking to
// help, or among an Event's Attendees.
async function personSeen(
  db: Db,
  ability: AppAbility,
  userId: string,
  seenOn: AccessResource
): Promise<ReportSnapshot | null> {
  const subject = await subjectOf(db, seenOn);
  if (!subject) return null;

  let message: string | null = null;
  let there = false;
  if (ability.can("manage_people", subject)) {
    const request = await db.accessRequest.findUnique({
      where: requestKey(seenOn, userId),
      select: { message: true },
    });
    message = request?.message ?? null;
    there = !!request || !!(await roleOn(db, seenOn, userId));
  }
  if (
    !there &&
    seenOn.type === "EVENT" &&
    ability.can("view_attendees", subject)
  )
    there =
      (await db.eventAttendee.count({
        where: { eventId: seenOn.id, userId },
      })) > 0;
  if (!there) return null;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, image: true },
  });
  return (
    user && {
      name: requesterName(user.name),
      text: message,
      photoUrl: user.image,
      seenOn: { ...seenOn, name: await resourceName(db, seenOn) },
    }
  );
}

const PROFILE = { name: true, description: true, photoUrl: true } as const;

// The target as the reporter sees it, or null when they can't.
async function snapshotOf(
  db: Db,
  ability: AppAbility,
  { type, id }: ReportTarget,
  seenOn: AccessResource | undefined
): Promise<ReportSnapshot | null> {
  if (type === "USER")
    return seenOn ? personSeen(db, ability, id, seenOn) : null;

  if (type === "EVENT") {
    const event = await db.event.findUnique({
      where: { id },
      select: {
        title: true,
        description: true,
        photoUrl: true,
        isDraft: true,
        removedAt: true,
        series: { select: { removedAt: true } },
      },
    });
    return event && isPubliclyVisible(event)
      ? {
          name: event.title,
          text: event.description,
          photoUrl: event.photoUrl,
          seenOn: null,
        }
      : null;
  }

  const found =
    type === "SERIES"
      ? await db.series.findUnique({
          where: { id, removedAt: null },
          select: PROFILE,
        })
      : type === "ORGANISER"
        ? await db.organiser.findUnique({ where: { id }, select: PROFILE })
        : await db.church.findUnique({ where: { id }, select: PROFILE });
  return (
    found && {
      name: found.name,
      text: found.description,
      photoUrl: found.photoUrl,
      seenOn: null,
    }
  );
}

// The snapshot with its photo safe from its uploader, who can't delete what a
// Report holds (see deleteUploads).
async function holdPhoto(
  tx: Db,
  snapshot: ReportSnapshot
): Promise<ReportSnapshot> {
  const photoUrl = snapshot.photoUrl && canonicalUploadUrl(snapshot.photoUrl);
  const owner = photoUrl && uploadUrlOwner(photoUrl);
  // Not an upload of ours, so nobody here can delete it.
  if (!owner) return snapshot;
  await lockUploads(tx, owner);
  return { ...snapshot, photoUrl };
}

type Submitted = { error: string } | Record<string, never>;

export async function submitReport(
  { target, seenOn, reason, note }: SubmitReportInput,
  opts?: WriteOptions
): Promise<Submitted> {
  const { ability, userId } = await resolveWrite(opts);
  if (!userId) return { error: "You must be signed in." };
  if (target.type === "USER" && target.id === userId)
    return { error: "You can't report yourself." };

  return prisma.$transaction(async (tx): Promise<Submitted> => {
    await lockReporter(tx, userId);
    await lockTarget(tx, target);
    const found = await snapshotOf(tx, ability, target, seenOn);
    if (!found) return { error: NOT_FOUND };

    const about = { targetType: target.type, targetId: target.id };
    const said = { reason, note: note || null };
    const mine = await tx.report.findFirst({
      where: { ...about, reporterId: userId, status: "OPEN" },
      select: { id: true },
    });
    if (mine) {
      // Its snapshot stays as it was: what they first saw may be gone by now.
      await tx.report.update({ where: { id: mine.id }, data: said });
      return {};
    }

    const today = await tx.report.count({
      where: {
        reporterId: userId,
        createdAt: { gt: new Date(Date.now() - DAY_MS) },
      },
    });
    if (today >= DAILY_LIMIT) return { error: TOO_MANY };

    const snapshot = await holdPhoto(tx, found);
    const waiting = await tx.report.count({
      where: { ...about, status: "OPEN" },
    });
    await tx.report.create({
      data: {
        ...about,
        ...said,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        reporterId: userId,
        reportedUserId: target.type === "USER" ? target.id : null,
      },
    });
    // Platform admins hear of a target once while its reports wait.
    if (waiting === 0)
      await trigger(tx, {
        actorId: userId,
        type: "CONTENT_REPORTED",
        key: reportedKey(target),
        data: target,
      });
    return {};
  });
}
