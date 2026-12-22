import "server-only";

import { revalidatePath, updateTag } from "next/cache";
import {
  NotificationType,
  type AccessRequestStatus,
  type GrantRole,
  type Prisma,
  type ResourceType,
} from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import {
  cancelManyNotifications,
  queueNotification,
  queueNotificationForUsers,
} from "@/domains/notifications/queue";
import {
  RESOURCE_PATHS,
  reviewHref,
} from "@/domains/access-requests/lib/constants";
import { accessRequestTags } from "@/domains/access-requests/lib/tags";
import { askingKey } from "@/domains/access-requests/lib/asking-key";
import { takesHelpers } from "@/domains/events/lib/helpers-wanted";
import { requesterName } from "@/domains/access-requests/lib/labels";
import {
  buildAbility,
  churchSubject,
  eventSubject,
  newEventSubject,
  organiserSubject,
  seriesSubject,
  type Action,
  type AppAbility,
} from "./lib/ability";
import { loadGrants } from "./lib/grants";
import {
  grantKey,
  highestRole,
  grantRow,
  lowestRole,
  onAnyOf,
  rank,
  requestKey,
  RESOURCE_IDS_SELECT,
  ROLE_LABELS,
  resourceColumn,
  resourceIdOf,
  type AccessResource,
  type ResourceIds,
} from "./lib/roles";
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

async function subjectOf(db: Db, r: AccessResource) {
  switch (r.type) {
    case "EVENT": {
      const event = await db.event.findUnique({
        where: { id: r.id },
        select: {
          id: true,
          churchId: true,
          organiserId: true,
          seriesId: true,
          isDraft: true,
        },
      });
      return event && eventSubject(event);
    }
    case "SERIES": {
      const series = await db.series.findUnique({
        where: { id: r.id },
        select: { id: true, churchId: true, organiserId: true },
      });
      return series && seriesSubject(series);
    }
    case "CHURCH": {
      const church = await db.church.findUnique({
        where: { id: r.id },
        select: { id: true },
      });
      return church && churchSubject(church);
    }
    case "ORGANISER": {
      const organiser = await db.organiser.findUnique({
        where: { id: r.id },
        select: { id: true, churchId: true },
      });
      return organiser && organiserSubject(organiser);
    }
  }
}

type Subject = NonNullable<Awaited<ReturnType<typeof subjectOf>>>;

// The resource, if `ability` may choose its people.
async function managed(
  db: Db,
  ability: AppAbility,
  r: AccessResource
): Promise<Failure | { subject: Subject }> {
  const subject = await subjectOf(db, r);
  if (!subject) return { error: "Resource not found." };
  if (!ability.can("manage_people", subject)) return { error: "Unauthorised." };
  return { subject };
}

async function roleOn(
  db: Db,
  r: AccessResource,
  userId: string
): Promise<GrantRole | null> {
  const held = await db.grant.findUnique({
    where: grantKey(r, userId),
    select: { role: true },
  });
  return held?.role ?? null;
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
// still that role.
async function deleteRole(
  db: Db,
  r: AccessResource,
  userId: string,
  only?: GrantRole
) {
  await db.grant.deleteMany({
    where: { userId, ...resourceColumn(r), role: only },
  });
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
// hears how it was decided. Each is queued in the change's transaction.

// Each asking (see askingKey) is news once.

async function nameOf(db: Db, r: AccessResource): Promise<string> {
  switch (r.type) {
    case "EVENT":
      return (
        (
          await db.event.findUnique({
            where: { id: r.id },
            select: { title: true },
          })
        )?.title ?? "an event"
      );
    case "SERIES":
      return (
        (
          await db.series.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "a series"
      );
    case "CHURCH":
      return (
        (
          await db.church.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "a church"
      );
    case "ORGANISER":
      return (
        (
          await db.organiser.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "an organiser"
      );
  }
}

// Everyone who may choose the resource's people, other than the requester:
// candidates hold a Grant on it or on the Series, Organiser or Church above
// it, and the Ability decides. Platform admins hear only when nobody else can
// review.
async function reviewerIds(
  db: Db,
  r: AccessResource,
  subject: Subject,
  requesterId: string
): Promise<string[]> {
  // The resource and those above it: a Grant on any of them may reach it.
  const chain = {
    ...(subject as Partial<ResourceIds>),
    ...resourceColumn(r),
  };

  const candidates = await db.user.findMany({
    where: {
      id: { not: requesterId },
      grants: { some: { OR: onAnyOf(chain) } },
    },
    select: { id: true },
  });
  const reviewers: string[] = [];
  for (const { id } of candidates) {
    if (buildAbility(await loadGrants(id)).can("manage_people", subject))
      reviewers.push(id);
  }
  if (reviewers.length > 0) return reviewers;

  const admins = await db.platformRoleAssignment.findMany({
    where: { role: "PLATFORM_ADMIN", userId: { not: requesterId } },
    select: { userId: true },
  });
  return admins.map((a) => a.userId);
}

async function notifyReviewers(
  db: Db,
  r: AccessResource,
  subject: Subject,
  request: { id: string; updatedAt: Date; requesterId: string }
) {
  const [requester, name] = await Promise.all([
    db.user.findUnique({
      where: { id: request.requesterId },
      select: { name: true },
    }),
    nameOf(db, r),
  ]);
  await queueNotificationForUsers(
    await reviewerIds(db, r, subject, request.requesterId),
    {
      type: NotificationType.ROLE_REQUEST_RECEIVED,
      title: "New helper request",
      body: `${requesterName(requester?.name)} asked to help with ${name}.`,
      data: {
        type: "access_request",
        url: reviewHref(r.type, r.id, request.id),
      },
      dedupeKey: askingKey(request),
    },
    db
  );
}

// The request is no longer waiting: reviewers who have not heard yet won't.
async function withdrawFromReviewers(
  db: Db,
  request: { id: string; updatedAt: Date }
) {
  await cancelManyNotifications(
    {
      type: NotificationType.ROLE_REQUEST_RECEIVED,
      dedupeKey: askingKey(request),
    },
    db
  );
}

async function notifyOutcome(
  db: Db,
  r: AccessResource,
  request: { id: string; updatedAt: Date; requesterId: string },
  decision: "APPROVED" | "DENIED",
  role: GrantRole
) {
  const name = await nameOf(db, r);
  await queueNotification(
    {
      userId: request.requesterId,
      type: NotificationType.ROLE_REQUEST_OUTCOME,
      ...(decision === "APPROVED"
        ? {
            title: "Request approved",
            body: `Approved as ${ROLE_LABELS[role]} for ${name}.`,
          }
        : {
            title: "Request declined",
            body: `Your request to help with ${name} was declined.`,
          }),
      data: {
        type: "access_request",
        url: `/${RESOURCE_PATHS[r.type]}/${r.id}`,
      },
      dedupeKey: askingKey(request),
    },
    db
  );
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
  // Church pages list who runs them.
  if (type === "CHURCH") updateTag("churches");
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
    if (!subject) return { error: "Resource not found." };
    if (ability.can(LOWEST_ROLE_CAPABILITY[resource.type], subject))
      return { error: "You already have access to this resource." };
    if (resource.type === "EVENT") {
      const event = await tx.event.findUnique({
        where: { id: resource.id },
        select: { isDraft: true, datetime: true, cancelledAt: true },
      });
      // A draft is only for those who may edit it: to anyone else it doesn't
      // exist, so asking about one says no more than a wrong id would.
      if (!event || event.isDraft) return { error: "Resource not found." };
      if (!takesHelpers(event))
        return { error: "This Event no longer takes helpers." };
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
    await notifyReviewers(tx, resource, subject, request);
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
    await notifyOutcome(tx, resource, request, decision, role);

    // The request remembers the role it gave, so revoking it never takes a
    // role it did not give. It gives none to someone already holding that
    // role or a higher one here.
    if (
      decision === "APPROVED" &&
      (await raiseTo(tx, resource, request.requesterId, role, userId))
    )
      await tx.accessRequest.update({
        where: { id: requestId },
        data: { grantedRole: role },
      });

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

    if (request.grantedRole)
      await deleteRole(tx, resource, request.requesterId, request.grantedRole);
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
      return { granted: await raiseTo(tx, resource, userId, role, actorId) };
    }
  );
  if ("error" in result) return result;

  if (result.granted) invalidate({ resource, userId });
  return result;
}

// Takes away the user's Grant on the resource. An approved Access request
// that gave it is revoked with it. A Church admin is not removed this way.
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
    if (current === "CHURCH_ADMIN")
      return { error: "Cannot remove a church admin." };
    await deleteRole(tx, resource, userId);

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
