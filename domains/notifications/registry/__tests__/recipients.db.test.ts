jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));
jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));

import { NotificationType, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { cancelEvent } from "@/domains/events/lifecycle";
import { reviewerIds } from "@/domains/roles/reviewers";
import { fanOut } from "../../fan-out";
import { pushDisabled } from "../../preferences";
import { REGISTRY, definitionOf } from "..";

// Always ahead: an Event that has happened can't be cancelled.
const START = new Date(Date.now() + 24 * 60 * 60 * 1000);

// c1 ── s1 ── e2      c1 ── e1
afterEach(() => jest.restoreAllMocks());

beforeEach(async () => {
  await Promise.all(["admin", "u1", "u2", "u3"].map((id) => makeUser(id)));
  await makeChurch("c1");
  await makeSeries("s1", "c1");
  await makeEvent({ id: "e1", churchId: "c1", datetime: START });
  await makeEvent({
    id: "e2",
    churchId: "c1",
    seriesId: "s1",
    datetime: START,
  });
  await prisma.grant.create({
    data: { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
  });
});

const trigger = <D>(data: D) => ({ key: "k", data, fireAt: new Date() });

function prefer(userId: string, config: Prisma.InputJsonValue) {
  return prisma.notificationPreference.create({
    data: { userId, type: "EVENT_REMINDER", config },
  });
}

describe("EVENT_REMINDER", () => {
  const reminder = definitionOf("EVENT_REMINDER");
  const data = {
    eventId: "e1",
    hours: 2,
    eventDatetime: START.toISOString(),
  };
  const recipients = (over: Partial<typeof data> = {}) =>
    reminder.recipients(prisma, trigger({ ...data, ...over }));

  beforeEach(async () => {
    for (const id of ["u1", "u2", "u3"]) await attend("e1", id);
    await prefer("u2", { hoursBeforeEvent: 2 });
    await prefer("u3", { hoursBeforeEvent: 24 });
  });

  it("reaches those whose offset is this one, 2 hours by default", async () => {
    expect((await recipients()).sort()).toEqual(["u1", "u2"]);
    expect(await recipients({ hours: 24 })).toEqual(["u3"]);
  });

  it("gives a preference with no config the default offset", async () => {
    await makeUser("u4");
    await attend("e1", "u4");
    await prisma.notificationPreference.create({
      data: { userId: "u4", type: "EVENT_REMINDER" },
    });
    expect((await recipients()).sort()).toEqual(["u1", "u2", "u4"]);
  });

  it("reaches nobody once the Event is gone", async () => {
    expect(await recipients({ eventId: "gone" })).toEqual([]);
  });

  it.each([
    ["cancelled", { cancelledAt: new Date() }],
    ["a draft", { isDraft: true }],
    ["moved", { datetime: new Date(START.getTime() + 3_600_000) }],
  ])("reaches nobody once the Event is %s", async (_, change) => {
    await prisma.event.update({ where: { id: "e1" }, data: change });
    expect(await recipients()).toEqual([]);
  });

  it("snapshots the Event, or nothing once it is gone", async () => {
    expect(await reminder.snapshotFor(prisma, data)).toEqual({
      ...data,
      eventTitle: "Event e1",
      timezone: null,
      location: null,
    });
    await prisma.event.update({
      where: { id: "e1" },
      data: { timezone: "Australia/Perth", location: "Hall" },
    });
    expect(await reminder.snapshotFor(prisma, data)).toMatchObject({
      timezone: "Australia/Perth",
      location: "Hall",
    });
    expect(
      await reminder.snapshotFor(prisma, { ...data, eventId: "gone" })
    ).toBeNull();
  });
});

describe("NEW_SERIES_SESSION", () => {
  const session = definitionOf("NEW_SERIES_SESSION");
  const data = { seriesId: "s1", eventId: "e2" };

  it("reaches the Series' followers", async () => {
    await follow("s1", "u1");
    await attend("e2", "u2");
    expect(await session.recipients(prisma, trigger(data))).toEqual(["u1"]);
  });

  it("snapshots the session, or nothing once it is gone", async () => {
    expect(await session.snapshotFor(prisma, data)).toEqual({
      ...data,
      seriesTitle: "Series s1",
      eventTitle: "Event e2",
      eventDatetime: START.toISOString(),
      timezone: null,
    });
    await prisma.event.update({
      where: { id: "e2" },
      data: { datetime: null },
    });
    expect(await session.snapshotFor(prisma, data)).toMatchObject({
      eventDatetime: null,
    });
    expect(
      await session.snapshotFor(prisma, { ...data, eventId: "gone" })
    ).toBeNull();
  });
});

describe("EVENT_CANCELLED", () => {
  const cancelled = definitionOf("EVENT_CANCELLED");

  it("reaches each of the Audience once", async () => {
    await attend("e2", "u1");
    await prisma.savedEvent.create({ data: { userId: "u1", eventId: "e2" } });
    await follow("s1", "u1");
    // u2 only saved it.
    await prisma.savedEvent.create({ data: { userId: "u2", eventId: "e2" } });
    expect(
      (await cancelled.recipients(prisma, trigger({ eventId: "e2" }))).sort()
    ).toEqual(["u1", "u2"]);
  });

  it("snapshots the Event, or nothing once it is gone", async () => {
    expect(await cancelled.snapshotFor(prisma, { eventId: "e1" })).toEqual({
      eventId: "e1",
      eventTitle: "Event e1",
      reason: null,
    });
    await prisma.event.update({
      where: { id: "e1" },
      data: { cancellationReason: "Rain" },
    });
    expect(
      await cancelled.snapshotFor(prisma, { eventId: "e1" })
    ).toMatchObject({ reason: "Rain" });
    expect(await cancelled.snapshotFor(prisma, { eventId: "gone" })).toBeNull();
  });
});

describe("actors", () => {
  it("the admin who cancels doesn't hear about it", async () => {
    await attend("e1", "admin");
    await attend("e1", "u1");
    const admin = as("admin", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    expect(await cancelEvent("e1", "Rain", admin)).toEqual({});

    const t = await prisma.notificationTrigger.findUniqueOrThrow({
      where: {
        type_key: { type: "EVENT_CANCELLED", key: "cancelled:e1" },
      },
    });
    await fanOut(
      {
        triggerId: t.id,
        generation: t.generation,
        fireAt: t.fireAt.toISOString(),
      },
      { sendTrigger: async () => {}, sendPush: async () => {} }
    );

    expect(
      await prisma.notification.findMany({ select: { userId: true } })
    ).toEqual([{ userId: "u1" }]);
  });
});

describe("ROLE_REQUEST_RECEIVED", () => {
  const received = definitionOf("ROLE_REQUEST_RECEIVED");
  const resource = { type: "CHURCH", id: "c1" } as const;
  const data = { requestId: "r1", requesterId: "u1", resource };

  it("reaches whoever may review the request", async () => {
    const ids = await received.recipients(prisma, trigger(data));
    expect(ids).toEqual(await reviewerIds(prisma, resource, "u1"));
    expect(ids).toEqual(["admin"]);
  });

  const onEvent = { ...data, resource: { type: "EVENT", id: "e1" } } as const;
  const reached = async (over: object = onEvent) =>
    (await received.recipients(prisma, trigger({ ...data, ...over }))).sort();

  it("reaches managers from the resource and above, never the requester", async () => {
    await prisma.grant.createMany({
      data: [
        { userId: "u2", eventId: "e1", role: "EVENT_MANAGER" },
        { userId: "u1", eventId: "e1", role: "EVENT_MANAGER" },
      ],
    });
    expect(await reached()).toEqual(["admin", "u2"]);
  });

  it("skips those who may help but not review", async () => {
    await prisma.grant.create({
      data: { userId: "u2", eventId: "e1", role: "EVENT_EDITOR" },
    });
    expect(await reached()).toEqual(["admin"]);
  });

  it("reaches an Organiser's managers and the Church's admins", async () => {
    await makeOrganiser("o1", "c1");
    await prisma.grant.create({
      data: { userId: "u2", organiserId: "o1", role: "ORGANISER_ADMIN" },
    });
    expect(
      await reached({ resource: { type: "ORGANISER", id: "o1" } })
    ).toEqual(["admin", "u2"]);
  });

  it("reaches platform admins only when nobody else can review", async () => {
    await prisma.platformRoleAssignment.create({
      data: { userId: "u2", role: "PLATFORM_ADMIN" },
    });
    expect(await reached()).toEqual(["admin"]);

    await makeChurch("c2");
    expect(await reached({ resource: { type: "CHURCH", id: "c2" } })).toEqual([
      "u2",
    ]);
  });

  it("snapshots who asked, for what, and where to review it", async () => {
    const snapshot = {
      requesterName: "Someone",
      resourceName: "Church c1",
      url: "/churches/c1/helpers/r1",
    };
    expect(await received.snapshotFor(prisma, data)).toEqual(snapshot);

    await prisma.user.update({ where: { id: "u1" }, data: { name: "Ann" } });
    expect(await received.snapshotFor(prisma, data)).toEqual({
      ...snapshot,
      requesterName: "Ann",
    });
  });
});

describe("ROLE_REQUEST_OUTCOME", () => {
  const outcome = definitionOf("ROLE_REQUEST_OUTCOME");
  const data = {
    requesterId: "u1",
    resource: { type: "SERIES", id: "s1" },
    decision: "APPROVED",
    role: "SERIES_HELPER",
  } as const;

  it("reaches the requester", async () => {
    expect(await outcome.recipients(prisma, trigger(data))).toEqual(["u1"]);
  });

  it("snapshots the decision", async () => {
    expect(await outcome.snapshotFor(prisma, data)).toEqual({
      resourceName: "Series s1",
      decision: "APPROVED",
      roleLabel: "Series Helper",
      url: "/series/s1",
    });
  });
});

describe("pushDisabled", () => {
  const pairs = ["u1", "u2"].map((userId) => ({
    userId,
    type: NotificationType.EVENT_CANCELLED,
  }));

  beforeEach(async () => {
    await prisma.notificationPreference.create({
      data: { userId: "u1", type: "EVENT_CANCELLED", enabled: false },
    });
    // Another type's row says nothing about this one.
    await prisma.notificationPreference.create({
      data: { userId: "u2", type: "EVENT_REMINDER", enabled: false },
    });
  });

  it("is those who turned the type off", async () => {
    expect(await pushDisabled(prisma, pairs)).toEqual(
      new Set(["u1:EVENT_CANCELLED"])
    );
    expect(await pushDisabled(prisma, [])).toEqual(new Set());
  });

  it("includes those with no say on a type that is off by default", async () => {
    jest.replaceProperty(REGISTRY.EVENT_CANCELLED, "pushDefault", false);
    await prisma.notificationPreference.create({
      data: { userId: "u3", type: "EVENT_CANCELLED", enabled: true },
    });
    expect(
      await pushDisabled(prisma, [
        ...pairs,
        { userId: "u3", type: "EVENT_CANCELLED" },
      ])
    ).toEqual(new Set(["u1:EVENT_CANCELLED", "u2:EVENT_CANCELLED"]));
  });
});

describe.each(["ROLE_GRANTED", "ROLE_REMOVED"] as const)("%s", (type) => {
  const definition = definitionOf(type);
  const data = {
    userId: "u1",
    resource: { type: "CHURCH", id: "c1" },
    role: "CHURCH_TEAM",
  } as const;

  it("is for the person, naming the resource and the role", async () => {
    expect(await definition.recipients(prisma, trigger(data))).toEqual(["u1"]);
    const { name } = await prisma.church.findUniqueOrThrow({
      where: { id: "c1" },
    });
    expect(await definition.snapshotFor(prisma, data)).toEqual({
      resourceName: name,
      roleLabel: "Church Team",
      url: "/churches/c1",
    });
  });
});
