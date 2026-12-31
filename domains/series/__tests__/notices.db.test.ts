// Who hears that a Series is cancelled or back on: each person once, however
// many of its sessions they were coming to.
jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import type { Transport } from "@/domains/notifications/transport";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeEvent,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { cancelSeries, removeSeries, uncancelSeries } from "../lifecycle";

const transport: Transport = {
  sendTrigger: async () => {},
  sendPush: async () => {},
};
const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });
const cancel = async (reason = "No leader") =>
  expect(await cancelSeries("s1", reason, admin())).toEqual({});
const bringBack = async () =>
  expect(await uncancelSeries("s1", admin())).toEqual({});

// Fans out every notice of these types still waiting.
async function send(...types: NotificationType[]) {
  const pending = await prisma.notificationTrigger.findMany({
    where: { type: { in: types }, firedAt: null, withdrawnAt: null },
  });
  for (const t of pending)
    await fanOut(
      {
        triggerId: t.id,
        generation: t.generation,
        fireAt: t.fireAt.toISOString(),
      },
      transport,
      t.fireAt
    );
}
const both = () => send("SERIES_CANCELLED", "SERIES_BACK_ON");
const told = async (type: NotificationType) =>
  (
    await prisma.notification.findMany({
      where: { type },
      orderBy: { userId: "asc" },
    })
  ).map((n) => n.userId);

beforeEach(async () => {
  for (const id of ["admin", "u1", "u2", "u3", "u4"]) await makeUser(id);
  await makeChurch("c1");
  await makeSeries("s1", "c1");
  const start = Date.now() + 72 * 3_600_000;
  const upcoming = {
    churchId: "c1",
    seriesId: "s1",
    datetime: new Date(start),
    endDatetime: new Date(start + 3_600_000),
  };
  for (const id of ["a", "b", "c"]) await makeEvent({ id, ...upcoming });
  await makeEvent({ id: "gone", ...upcoming, removedAt: new Date() });
  await makeEvent({
    id: "earlier",
    ...upcoming,
    cancelledAt: new Date("2026-01-01T00:00:00.000Z"),
  });

  // u1 comes to three sessions and follows the Series; u2 saved one. The
  // sessions of u3 and u4 aren't the ones being cancelled.
  for (const id of ["a", "b", "c"]) await attend(id, "u1");
  await follow("s1", "u1");
  await follow("s1", "admin");
  await prisma.savedEvent.create({ data: { eventId: "a", userId: "u2" } });
  await attend("gone", "u3");
  await attend("earlier", "u4");
});

it("cancelling tells each person once, and not whoever did it", async () => {
  await cancel();
  await both();

  expect(await told("SERIES_CANCELLED")).toEqual(["u1", "u2"]);
  expect(
    await prisma.notificationTrigger.count({
      where: { type: "EVENT_CANCELLED" },
    })
  ).toBe(0);
  expect(
    (await prisma.notification.findFirstOrThrow({ where: { userId: "u1" } }))
      .data
  ).toEqual({ seriesId: "s1", seriesTitle: "Series s1", reason: "No leader" });
});

it("brought back before that was sent, nobody hears of either", async () => {
  await cancel();
  await bringBack();
  await both();

  expect(await prisma.notification.count()).toBe(0);
});

it("brought back after it was sent, the same people hear", async () => {
  await cancel();
  await both();
  await bringBack();
  await both();

  expect(await told("SERIES_BACK_ON")).toEqual(["u1", "u2"]);
});

it("cancelled again before 'back on' was sent, only that is said", async () => {
  await cancel();
  await both();
  await bringBack();
  await cancel("Still no leader");
  await both();

  expect(await told("SERIES_BACK_ON")).toEqual([]);
  expect(await told("SERIES_CANCELLED")).toEqual(["u1", "u1", "u2", "u2"]);
});

it("removed meanwhile, the cancellation is still said but not 'back on'", async () => {
  const remove = () =>
    prisma.$transaction((tx) =>
      removeSeries(tx, "s1", { reason: "Spam", byId: "admin" })
    );
  await cancel();
  await both();
  await bringBack();
  await remove();
  await both();
  expect(await told("SERIES_BACK_ON")).toEqual([]);

  await prisma.series.update({
    where: { id: "s1" },
    data: { removedAt: null },
  });
  await prisma.notification.deleteMany();
  await cancel();
  await remove();
  await both();
  expect(await told("SERIES_CANCELLED")).toEqual(["u1", "u2"]);
});
