jest.mock("server-only", () => ({}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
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
  data: Omit<
    Prisma.AccessRequestUncheckedCreateInput,
    "id" | "requesterId" | "requestedRole"
  >
) {
  return prisma.accessRequest.create({
    data: { id, requesterId, requestedRole: "EVENT_EDITOR", ...data },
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
    await makeUser("platform");
    const onEvent = await prisma.accessRequest.findUniqueOrThrow({
      where: { id: "on-event" },
    });
    await prisma.notification.create({
      data: {
        userId: "platform",
        type: "ROLE_REQUEST_RECEIVED",
        title: "New helper request",
        body: "",
        scheduledFor: new Date(),
        dedupeKey: askingKey(onEvent),
      },
    });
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
      church: [{ churchId: "c1", role: "CHURCH_EVENT_CREATOR" }],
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
