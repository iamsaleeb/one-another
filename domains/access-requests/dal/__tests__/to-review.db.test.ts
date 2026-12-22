jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import { trigger } from "@/domains/notifications/triggers";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { countRequestsToReview, getRequestsToReview } from "../to-review";
import { askingKey } from "../../lib/asking-key";

// Against real Postgres: Prisma renders an empty accessibleBy branch inside
// an OR as `1=0 AND ...`, which the in-memory fake does not reproduce.

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);
const DAY = 24 * 60 * 60 * 1000;
const upcoming = { isDraft: false, datetime: new Date(Date.now() + DAY) };

function ask(
  id: string,
  requesterId: string,
  data: Omit<Prisma.AccessRequestUncheckedCreateInput, "id" | "requesterId">
) {
  return prisma.accessRequest.create({
    data: { id, requesterId, ...data },
  });
}

beforeEach(async () => {
  for (const id of ["asker", "admin"]) await makeUser(id);
  await makeChurch("c1");
  await makeChurch("c2");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1", "o1");
  // e1 is a session of s1.
  await makeEvent({
    id: "e1",
    churchId: "c1",
    organiserId: "o1",
    seriesId: "s1",
    ...upcoming,
  });
  await makeEvent({ id: "e2", churchId: "c2", ...upcoming });
  await makeEvent({
    id: "over",
    churchId: "c1",
    isDraft: false,
    datetime: new Date(Date.now() - DAY),
  });
  await makeEvent({
    id: "called-off",
    churchId: "c1",
    ...upcoming,
    cancelledAt: new Date(),
  });

  // Oldest first in the list.
  await ask("on-church", "asker", {
    resourceType: "CHURCH",
    churchId: "c1",
    createdAt: minutesAgo(40),
  });
  await ask("on-organiser", "asker", {
    resourceType: "ORGANISER",
    organiserId: "o1",
    createdAt: minutesAgo(30),
  });
  await ask("on-series", "asker", {
    resourceType: "SERIES",
    seriesId: "s1",
    createdAt: minutesAgo(20),
  });
  await ask("on-event", "asker", {
    resourceType: "EVENT",
    eventId: "e1",
    createdAt: minutesAgo(10),
  });
  // Elsewhere, already answered, or the reviewer's own: never listed.
  await ask("other-church", "asker", { resourceType: "EVENT", eventId: "e2" });
  await ask("answered", "admin", {
    resourceType: "SERIES",
    seriesId: "s1",
    status: "DENIED",
  });
  await ask("own", "admin", { resourceType: "EVENT", eventId: "e1" });
  // On Events that no longer take Helpers: wait on nobody.
  await ask("on-over", "asker", { resourceType: "EVENT", eventId: "over" });
  await ask("on-called-off", "asker", {
    resourceType: "EVENT",
    eventId: "called-off",
  });
});

// Tells whoever may review the request, as its asking does in the app. With no
// Grant rows here, that is the platform admins of the moment.
async function notifyReviewers(requestId: string) {
  const request = await prisma.accessRequest.findUniqueOrThrow({
    where: { id: requestId },
  });
  const key = askingKey(request);
  await trigger(prisma, {
    type: "ROLE_REQUEST_RECEIVED",
    key,
    data: {
      requestId,
      requesterId: request.requesterId,
      resource: { type: "EVENT", id: String(request.eventId) },
    },
  });
  const t = await prisma.notificationTrigger.findUniqueOrThrow({
    where: { type_key: { type: "ROLE_REQUEST_RECEIVED", key } },
  });
  await fanOut(
    {
      triggerId: t.id,
      generation: t.generation,
      fireAt: t.fireAt.toISOString(),
    },
    { sendTrigger: async () => {}, sendPush: async () => {} }
  );
}

async function makePlatformAdmin(userId: string) {
  await makeUser(userId);
  await prisma.platformRoleAssignment.create({
    data: { userId, role: "PLATFORM_ADMIN" },
  });
}

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id);

describe("Access requests to review", () => {
  it("a Church admin reviews every pending request in their Church", async () => {
    const { ability } = as("admin", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    expect(ids(await getRequestsToReview("admin", ability))).toEqual([
      "on-church",
      "on-organiser",
      "on-series",
      "on-event",
    ]);
    expect(await countRequestsToReview("admin", ability)).toBe(4);
  });

  it("an Event manager reviews only their Event's requests", async () => {
    // No rule reaches a Church, Organiser or Series, so only the Event
    // branch is sent.
    const { ability } = as("admin", {
      event: [{ eventId: "e1", role: "EVENT_MANAGER" }],
    });
    expect(ids(await getRequestsToReview("admin", ability))).toEqual([
      "on-event",
    ]);
  });

  it("a Series manager reviews their Series and its sessions", async () => {
    const { ability } = as("admin", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    expect(ids(await getRequestsToReview("admin", ability))).toEqual([
      "on-series",
      "on-event",
    ]);
  });

  it("a platform admin sees just the askings they were notified of", async () => {
    await makePlatformAdmin("platform");
    await notifyReviewers("on-event");
    // An admin since, so never told of it.
    await makePlatformAdmin("latecomer");
    const late = as("latecomer", { isPlatformAdmin: true }).ability;
    expect(await getRequestsToReview("latecomer", late)).toEqual([]);

    const { ability } = as("platform", { isPlatformAdmin: true });
    expect(ids(await getRequestsToReview("platform", ability))).toEqual([
      "on-event",
    ]);
    expect(await countRequestsToReview("platform", ability)).toBe(1);

    // Asked again after a decision, it is a new asking they have not heard of.
    await prisma.accessRequest.update({
      where: { id: "on-event" },
      data: { message: "again" },
    });
    expect(await countRequestsToReview("platform", ability)).toBe(0);
  });

  it("an Event creator has none to review", async () => {
    const { ability } = as("admin", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    expect(await getRequestsToReview("admin", ability)).toEqual([]);
    expect(await countRequestsToReview("admin", ability)).toBe(0);
  });

  it("each links to its review screen and names what was asked for", async () => {
    const { ability } = as("admin", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    const [onChurch, onOrganiser, onSeries, onEvent] =
      await getRequestsToReview("admin", ability);
    expect(onChurch).toMatchObject({
      href: "/churches/c1/helpers/on-church",
      resourceName: "Church c1",
    });
    expect(onOrganiser).toMatchObject({
      href: "/organisers/o1/helpers/on-organiser",
      resourceName: "Organiser o1",
    });
    expect(onSeries).toMatchObject({
      href: "/series/s1/helpers/on-series",
      resourceName: "Series s1",
    });
    expect(onEvent).toMatchObject({
      href: "/events/e1/helpers/on-event",
      resourceName: "Event e1",
    });
  });
});
