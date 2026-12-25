jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("@/auth", () => ({ auth: jest.fn() }));

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import type { Transport } from "@/domains/notifications/transport";
import { makeChurch, makeUser, triggerOf } from "@/test/db/factories";
import { completeOnboardingAction } from "../onboarding";

const THREE_DAYS = 3 * 24 * 3_600_000;
const TYPE = "NUDGE_GET_STARTED";
const transport: Transport = {
  sendTrigger: async () => {},
  sendPush: async () => {},
};

beforeEach(async () => {
  await makeUser("u1");
  (auth as jest.Mock).mockResolvedValue({ user: { id: "u1" } });
});

// Onboards u1, then fans out the nudge as if its time had come.
async function onboardAndWait(
  meanwhile: () => Promise<unknown> = async () => {}
) {
  const before = Date.now();
  expect(await completeOnboardingAction({ name: "Jane" })).toEqual({});

  const t = await triggerOf(TYPE, "get-started:u1");
  if (!t) throw new Error("no nudge recorded");
  expect(t).toMatchObject({ data: { userId: "u1" }, actorId: null });
  expect(t.fireAt.getTime()).toBeGreaterThanOrEqual(before + THREE_DAYS);
  expect(t.fireAt.getTime()).toBeLessThanOrEqual(Date.now() + THREE_DAYS);

  await meanwhile();
  await fanOut(
    {
      triggerId: t.id,
      generation: t.generation,
      fireAt: t.fireAt.toISOString(),
    },
    transport,
    t.fireAt
  );
  return (await prisma.notification.findMany({ where: { type: TYPE } })).map(
    (n) => n.userId
  );
}

it("a new member who follows no Church hears after three days", async () => {
  expect(await onboardAndWait()).toEqual(["u1"]);
});

it("one who followed a Church doesn't", async () => {
  await makeChurch("c1");
  await prisma.churchFollower.create({
    data: { churchId: "c1", userId: "u1" },
  });

  expect(await onboardAndWait()).toEqual([]);
});

it("one who deleted their account first is told nothing", async () => {
  expect(
    await onboardAndWait(() => prisma.user.delete({ where: { id: "u1" } }))
  ).toEqual([]);
  const t = await triggerOf(TYPE, "get-started:u1");
  expect(t?.firedAt).not.toBeNull();
});

it("saving onboarding again doesn't nudge a second time", async () => {
  expect(await onboardAndWait()).toEqual(["u1"]);
  const fired = await triggerOf(TYPE, "get-started:u1");

  expect(await completeOnboardingAction({ name: "Jane" })).toEqual({});

  expect(await triggerOf(TYPE, "get-started:u1")).toEqual(fired);
});

it("stores the name and photo, and marks the member onboarded", async () => {
  const image = "https://example.com/jane.jpg";

  expect(await completeOnboardingAction({ name: "Jane", image })).toEqual({});

  expect(
    await prisma.user.findUniqueOrThrow({ where: { id: "u1" } })
  ).toMatchObject({ name: "Jane", image, onboardingCompleted: true });
});
