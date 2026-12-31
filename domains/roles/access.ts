import "server-only";

import { revalidatePath, updateTag } from "next/cache";
import type {
  AccessRequestStatus,
  GrantRole,
  Prisma,
  ResourceType,
} from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import { trigger, withdraw } from "@/domains/notifications/triggers";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { accessRequestTags } from "@/domains/access-requests/lib/tags";
import { askingKey } from "@/domains/access-requests/lib/asking-key";
import { takesHelpers } from "@/domains/events/lib/helpers-wanted";
import { isPubliclyVisible, REMOVED } from "@/domains/events/lib/visibility";
import { SERIES_CANCELLED } from "@/domains/series/lib/visibility";
import {
  newEventSubject,
  seriesSubject,
  type Action,
  type AppAbility,
} from "./lib/ability";
import {
  grantKey,
  highestRole,
  grantRow,
  lowestRole,
  rank,
  requestKey,
  RESOURCE_IDS_SELECT,
  resourceColumn,
  resourceIdOf,
  type AccessResource,
} from "./lib/roles";
import { isResourceRemoved, subjectOf, type Subject } from "./lib/subject";
import { roleOn } from "./reviewers";
import { resolveWrite, type WriteOptions } from "./lib/scoped-writes";

// Grants and Access requests (see GLOSSARY.md). Every Grant the app gives or
// takes away goes through here, so the rules hold everywhere: granting never
// lowers a role, revoking a Helper takes back only the Grant their request
// gave, and an Access request and the Grant it gave change together. Each
// change commits in one transaction; the pages it made stale are invalidated
// once it has committed.

type Done = Record<string, never>;
interface Failure {
  error: string;
}

// What even the lowest role on each kind of resource lets its holder do. A
// user who can already do it there, through any Grant, has nothing to ask for.
const LOWEST_ROLE_CAPABILITY: Record<ResourceType, Action> = {
  EVENT: "view_attendees",
  SERIES: "view_attendees",
  CHURCH: "create_event",
  ORGANISER: "create_event",
};

// ---------------------------------------------------------------------------
// Resources and their Grant rows

// The resource, if `ability` may choose its people. Nobody's role on something
// removed changes.
async function managed(
  db: Db,
  ability: AppAbility,
  r: AccessResource
): Promise<Failure | { subject: Subject }> {
  const subject = await subjectOf(db, r);
  if (!subject) return { error: "Resource not found." };
  if (!ability.can("manage_people", subject)) return { error: "Unauthorised." };
  if (await isResourceRemoved(db, r)) return { error: REMOVED };
  return { subject };
}

async function setRole(
  db: Db,
  r: AccessResource,
  userId: string,
  role: GrantRole,
  assignedBy: string | null
) {
  const row = grantRow(r, userId, role, assignedBy);
  await db.grant.upsert({
    where: grantKey(r, userId),
    update: { role, assignedBy },
    create: row,
  });
}

// Deletes the user's Grant on the resource; with `only`, just while it is
// still that role. True when there was one to delete.
async function deleteRole(
  db: Db,
  r: AccessResource,
  userId: string,
  only?: GrantRole
): Promise<boolean> {
  const { count } = await db.grant.deleteMany({
    where: { userId, ...resourceColumn(r), role: only },
  });
  return count > 0;
}

// Gives the user at least `role` on the resource, never lowering a higher
// one they already hold. True when anything changed.
async function raiseTo(
  db: Db,
  r: AccessResource,
  userId: string,
  role: GrantRole,
  assignedBy: string | null
): Promise<boolean> {
  const current = await roleOn(db, r, userId);
  if (current && rank(r.type, current) >= rank(r.type, role)) return false;
  await setRole(db, r, userId, role, assignedBy);
  return true;
}

// ---------------------------------------------------------------------------
// Access request rows

const REQUEST = {
  id: true,
  requesterId: true,
  status: true,
  resourceType: true,
  ...RESOURCE_IDS_SELECT,
  grantedRole: true,
  updatedAt: true,
} as const satisfies Prisma.AccessRequestSelect;

function resourceOf(
  request: Prisma.AccessRequestGetPayload<{ select: typeof REQUEST }>
): AccessResource {
  return { type: request.resourceType, id: resourceIdOf(request) };
}

// ---------------------------------------------------------------------------
// Notifications
//
// Whoever may review a request hears that it was made, and the requester
// hears how it was decided. Each is recorded in the change's transaction,
// keyed by the asking (see askingKey), so each asking is news once. Someone
// given or losing a role any other way hears that, keyed by person and
// resource, so the later of the two overtakes one not yet sent. A request
// still waiting two days on nudges its reviewers once.

const WAITING_NUDGE_AFTER_MS = 48 * 3_600_000;

// One per request: asking again moves it on.
const waitingKey = (requestId: string) => `request-waiting:${requestId}`;

async function recordAsking(
  db: Db,
  r: AccessResource,
  request: { id: string; updatedAt: Date; requesterId: string },
  actorId: string
) {
  await trigger(db, {
    actorId,
    type: "ROLE_REQUEST_RECEIVED",
    key: askingKey(request),
    data: {
      requestId: request.id,
      requesterId: request.requesterId,
      resource: r,
    },
  });
  await trigger(db, {
    actorId,
    type: "NUDGE_REQUESTS_WAITING",
    key: waitingKey(request.id),
    data: { requestId: request.id },
    fireAt: new Date(request.updatedAt.getTime() + WAITING_NUDGE_AFTER_MS),
  });
}

// The request is no longer waiting: reviewers who have not heard yet won't.
async function withdrawFromReviewers(
  db: Db,
  request: { id: string; updatedAt: Date }
) {
  await withdraw(db, {
    type: "ROLE_REQUEST_RECEIVED",
    key: askingKey(request),
  });
  await withdraw(db, {
    type: "NUDGE_REQUESTS_WAITING",
    key: waitingKey(request.id),
  });
}

async function recordOutcome(
  db: Db,
  r: AccessResource,
  request: { id: string; updatedAt: Date; requesterId: string },
  decision: "APPROVED" | "DENIED",
  role: GrantRole,
  actorId: string
) {
  await trigger(db, {
    actorId,
    type: "ROLE_REQUEST_OUTCOME",
    key: askingKey(request),
    data: { requesterId: request.requesterId, resource: r, decision, role },
  });
}

const roleKey = (r: AccessResource, userId: string) =>
  `grant:${userId}:${r.type}:${r.id}`;

async function recordGranted(
  db: Db,
  r: AccessResource,
  userId: string,
  role: GrantRole,
  actorId: string | null
) {
  const key = roleKey(r, userId);
  await withdraw(db, { type: "ROLE_REMOVED", key });
  await trigger(db, {
    actorId,
    type: "ROLE_GRANTED",
    key,
    data: { userId, resource: r, role },
  });
}

// `role` is the one they had.
async function recordRemoved(
  db: Db,
  r: AccessResource,
  userId: string,
  role: GrantRole,
  actorId: string | null
) {
  const key = roleKey(r, userId);
  await withdraw(db, { type: "ROLE_GRANTED", key });
  await trigger(db, {
    actorId,
    type: "ROLE_REMOVED",
    key,
    data: { userId, resource: r, role },
  });
}

// ---------------------------------------------------------------------------
// Stale pages

interface Stale {
  resource: AccessResource;
  userId: string;
  requestId?: string;
}

function invalidate({ resource, userId, requestId }: Stale) {
  const { type, id } = resource;
  updateTag(accessRequestTags.mine(type, id, userId));
  updateTag(accessRequestTags.pending(type, id));
  updateTag(accessRequestTags.resolved(type, id));
  if (requestId) updateTag(accessRequestTags.request(requestId));
  revalidatePath(`/${RESOURCE_PATHS[type]}/${id}/helpers`);
}

// Runs a change in one transaction and invalidates what it made stale once
// it has committed.
async function change(
  run: (tx: Db) => Promise<Failure | Stale>
): Promise<Failure | Done> {
  const result = await prisma.$transaction(run);
  if ("error" in result) return result;
  invalidate(result);
  return {};
}

// ---------------------------------------------------------------------------
// Access requests

export async function requestAccess(
  resource: AccessResource,
  message: string | undefined,
  opts?: WriteOptions
): Promise<Failure | Done> {
  const { ability, userId } = await resolveWrite(opts);
  if (!userId) return { error: "You must be signed in." };

  return change(async (tx) => {
    const subject = await subjectOf(tx, resource);
    if (!subject || (await isResourceRemoved(tx, resource)))
      return { error: "Resource not found." };
    if (ability.can(LOWEST_ROLE_CAPABILITY[resource.type], subject))
      return { error: "You already have access to this resource." };
    if (resource.type === "EVENT") {
      const event = await tx.event.findUnique({
        where: { id: resource.id },
        select: {
          isDraft: true,
          datetime: true,
          cancelledAt: true,
          removedAt: true,
          series: { select: { removedAt: true } },
        },
      });
      // A draft is only for those who may edit it: to anyone else it doesn't
      // exist, so asking about one says no more than a wrong id would.
      if (!event || !isPubliclyVisible(event))
        return { error: "Resource not found." };
      if (!takesHelpers(event))
        return { error: "This Event no longer takes helpers." };
    }
    if (resource.type === "SERIES") {
      const series = await tx.series.findUnique({
        where: { id: resource.id },
        select: { cancelledAt: true },
      });
      if (series?.cancelledAt) return { error: SERIES_CANCELLED };
    }

    const key = requestKey(resource, userId);
    const existing = await tx.accessRequest.findUnique({
      where: key,
      select: { status: true },
    });
    if (existing?.status === "PENDING")
      return { error: "You already have a pending request." };
    // Asking anew would clear the role the approval gave, and with it the
    // record revoking relies on.
    if (existing?.status === "APPROVED")
      return { error: "You already have access to this resource." };

    const request = await tx.accessRequest.upsert({
      where: key,
      create: {
        requesterId: userId,
        resourceType: resource.type,
        ...resourceColumn(resource),
        message,
      },
      update: {
        status: "PENDING",
        message,
        reviewedBy: null,
        reviewedAt: null,
        grantedRole: null,
      },
      select: { id: true, updatedAt: true, requesterId: true },
    });
    await recordAsking(tx, resource, request, userId);
    return { resource, userId };
  });
}

export async function cancelAccessRequest(
  requestId: string,
  opts?: WriteOptions
): Promise<Failure | Done> {
  const { userId } = await resolveWrite(opts);
  if (!userId) return { error: "You must be signed in." };

  return change(async (tx) => {
    const request = await tx.accessRequest.findUnique({
      where: { id: requestId },
      select: REQUEST,
    });
    if (!request) return { error: "Request not found." };
    if (request.requesterId !== userId) return { error: "Unauthorised." };

    const { count } = await tx.accessRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: { status: "CANCELLED", reviewedAt: new Date() },
    });
    if (count === 0) return { error: "Request is not pending." };
    await withdrawFromReviewers(tx, request);

    return { resource: resourceOf(request), userId, requestId };
  });
}

// Approving gives the role the reviewer picks (`opts.role`), the resource's
// lowest unless they pick another. Only someone who may manage the people of
// the resource reviews, so only a Church Admin gives a Church Admin.
export async function reviewAccessRequest(
  requestId: string,
  decision: Extract<AccessRequestStatus, "APPROVED" | "DENIED">,
  opts?: WriteOptions & { role?: GrantRole }
): Promise<Failure | Done> {
  const { ability, userId } = await resolveWrite(opts);
  if (!userId) return { error: "Unauthorised." };

  return change(async (tx) => {
    const request = await tx.accessRequest.findUnique({
      where: { id: requestId },
      select: REQUEST,
    });
    if (!request) return { error: "Request not found." };
    if (request.status !== "PENDING")
      return { error: "Request is no longer pending." };
    if (request.requesterId === userId) return { error: "Unauthorised." };

    const resource = resourceOf(request);
    const role = opts?.role ?? lowestRole(resource.type);
    if (rank(resource.type, role) < 0) return { error: "Invalid role." };
    const gate = await managed(tx, ability, resource);
    if ("error" in gate) return gate;

    // Claimed under the row lock: of two concurrent reviews, one wins.
    const { count } = await tx.accessRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: { status: decision, reviewedBy: userId, reviewedAt: new Date() },
    });
    if (count === 0) return { error: "Request was already processed." };
    await withdrawFromReviewers(tx, request);
    await recordOutcome(tx, resource, request, decision, role, userId);

    // The request remembers the role it gave, so revoking it never takes a
    // role it did not give. It gives none to someone already holding that
    // role or a higher one here.
    if (
      decision === "APPROVED" &&
      (await raiseTo(tx, resource, request.requesterId, role, userId))
    ) {
      await tx.accessRequest.update({
        where: { id: requestId },
        data: { grantedRole: role },
      });
      // The outcome is their news; an unsent removal is no longer true.
      await withdraw(tx, {
        type: "ROLE_REMOVED",
        key: roleKey(resource, request.requesterId),
      });
    }

    return { resource, userId: request.requesterId, requestId };
  });
}

// Takes back the Grant an approved Access request gave. A role it did not
// give (held already, or a promotion since) is not the request's to take, so
// it stays.
export async function revokeAccess(
  requestId: string,
  opts?: WriteOptions
): Promise<Failure | Done> {
  const { ability, userId } = await resolveWrite(opts);
  if (!userId) return { error: "Unauthorised." };

  return change(async (tx) => {
    const request = await tx.accessRequest.findUnique({
      where: { id: requestId },
      select: REQUEST,
    });
    if (!request) return { error: "Request not found." };
    if (request.status !== "APPROVED")
      return { error: "Access is not currently approved." };

    const resource = resourceOf(request);
    const gate = await managed(tx, ability, resource);
    if ("error" in gate) return gate;

    const { count } = await tx.accessRequest.updateMany({
      where: { id: requestId, status: "APPROVED" },
      data: { status: "REVOKED", reviewedBy: userId, reviewedAt: new Date() },
    });
    if (count === 0) return { error: "Access is not currently approved." };

    const { requesterId, grantedRole } = request;
    if (
      grantedRole &&
      (await deleteRole(tx, resource, requesterId, grantedRole))
    )
      await recordRemoved(tx, resource, requesterId, grantedRole, userId);
    return { resource, userId: request.requesterId, requestId };
  });
}

// ---------------------------------------------------------------------------
// Grants given directly

// Gives `userId` at least `role` on the resource. `granted` is false when
// they already held it or a higher role there.
export async function grant(
  resource: AccessResource,
  userId: string,
  role: GrantRole,
  opts?: WriteOptions
): Promise<Failure | { granted: boolean }> {
  const { ability, userId: actorId } = await resolveWrite(opts);
  if (rank(resource.type, role) < 0) return { error: "Invalid role." };

  const result = await prisma.$transaction(
    async (tx): Promise<Failure | { granted: boolean }> => {
      const gate = await managed(tx, ability, resource);
      if ("error" in gate) return gate;
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) return { error: "User not found." };
      const granted = await raiseTo(tx, resource, userId, role, actorId);
      if (granted) await recordGranted(tx, resource, userId, role, actorId);
      return { granted };
    }
  );
  if ("error" in result) return result;

  if (result.granted) invalidate({ resource, userId });
  return result;
}

// Takes away the user's Grant on the resource. An approved Access request
// that gave it is revoked with it. A Church admin is not removed this way, and
// nobody removes themselves: they could not undo it.
export async function removeGrant(
  resource: AccessResource,
  userId: string,
  opts?: WriteOptions
): Promise<Failure | Done> {
  const { ability, userId: actorId } = await resolveWrite(opts);

  return change(async (tx) => {
    const gate = await managed(tx, ability, resource);
    if ("error" in gate) return gate;

    const current = await roleOn(tx, resource, userId);
    if (userId === actorId) return { error: "You can't remove yourself." };
    if (current === "CHURCH_ADMIN")
      return { error: "Cannot remove a church admin." };
    await deleteRole(tx, resource, userId);
    if (current) await recordRemoved(tx, resource, userId, current, actorId);

    const approved = await tx.accessRequest.findFirst({
      where: { requesterId: userId, ...resourceColumn(resource) },
      select: { id: true, status: true },
    });
    if (approved?.status !== "APPROVED") return { resource, userId };

    await tx.accessRequest.update({
      where: { id: approved.id },
      data: { status: "REVOKED", reviewedBy: actorId, reviewedAt: new Date() },
    });
    return { resource, userId, requestId: approved.id };
  });
}

// The Creator Grant, given inside the Event or Series lifecycle's
// transaction: the creator becomes its Manager, unless a role above (an
// Admin's, or a Series Manager's for a session) already lets them run
// everything there, so no Grant outlives the role that made it redundant.
// `home` is where it was created, as the Ability sees it.
export async function grantCreator(
  tx: Db,
  ability: AppAbility,
  userId: string | null,
  created: AccessResource & { type: "EVENT" | "SERIES" },
  home: {
    churchId: string;
    organiserId: string | null;
    seriesId?: string | null;
  }
) {
  if (!userId) return;
  const where =
    created.type === "EVENT"
      ? newEventSubject({ ...home, seriesId: home.seriesId ?? null })
      : seriesSubject(home);
  if (ability.can("manage_people", where)) return;
  await raiseTo(tx, created, userId, highestRole(created.type), userId);
}
