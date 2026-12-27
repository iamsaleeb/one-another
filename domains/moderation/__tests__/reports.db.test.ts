jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import { signInAs } from "@/domains/roles/testing";
import {
  as,
  attend,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import { submitReportAction } from "../actions/reports";
import { submitReport } from "../reports";
import type { SubmitReportInput } from "../validations/reports";

// Submitting a Report (see GLOSSARY).

const NOT_FOUND = { error: "Not found." };
const removedAt = new Date("2026-01-01T00:00:00.000Z");
const member = as("u1");
const admin = as("admin", {
  church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
});

const about = (
  type: SubmitReportInput["target"]["type"],
  id: string,
  over: Partial<SubmitReportInput> = {}
): SubmitReportInput => ({ target: { type, id }, reason: "SPAM", ...over });

const reports = () => prisma.report.findMany({ orderBy: { createdAt: "asc" } });

beforeEach(async () => {
  for (const id of ["root", "admin", "u1", "u2", "u3"]) await makeUser(id);
  await prisma.platformRoleAssignment.create({
    data: { userId: "root", role: "PLATFORM_ADMIN" },
  });
  await makeChurch("c1");
  await makeChurch("c2");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1");
  await makeEvent({
    id: "e1",
    churchId: "c1",
    title: "Youth Night",
    description: "Come along",
    photoUrl: "https://blob.test/e1.jpg",
  });
});

describe("reporting content", () => {
  it("needs a signed-in user", async () => {
    expect(await submitReport(about("EVENT", "e1"), as(null))).toEqual({
      error: "You must be signed in.",
    });
    expect(await reports()).toEqual([]);
  });

  it("keeps the Event as it stood", async () => {
    expect(
      await submitReport(about("EVENT", "e1", { note: "Not real" }), member)
    ).toEqual({});
    await prisma.event.update({
      where: { id: "e1" },
      data: { title: "Changed", description: "Changed", photoUrl: null },
    });
    expect(await reports()).toEqual([
      expect.objectContaining({
        reporterId: "u1",
        targetType: "EVENT",
        targetId: "e1",
        reportedUserId: null,
        reason: "SPAM",
        note: "Not real",
        status: "OPEN",
        snapshot: {
          name: "Youth Night",
          text: "Come along",
          photoUrl: "https://blob.test/e1.jpg",
          seenOn: null,
        },
      }),
    ]);
  });

  it.each([
    ["SERIES", "s1", "Series s1"],
    ["ORGANISER", "o1", "Organiser o1"],
    ["CHURCH", "c1", "Church c1"],
  ] as const)("takes a report of a %s", async (type, id, name) => {
    expect(await submitReport(about(type, id), member)).toEqual({});
    const [report] = await reports();
    expect(report!.snapshot).toMatchObject({ name });
  });

  it("finds nothing its reporter can't see", async () => {
    await makeEvent({ id: "draft", churchId: "c1", isDraft: true });
    await makeEvent({ id: "gone", churchId: "c1", removedAt });
    await makeSeries("s2", "c1");
    await prisma.series.update({ where: { id: "s2" }, data: { removedAt } });
    await makeEvent({ id: "session", churchId: "c1", seriesId: "s2" });
    for (const target of [
      about("EVENT", "draft"),
      about("EVENT", "gone"),
      about("EVENT", "session"),
      about("SERIES", "s2"),
      about("EVENT", "nope"),
      about("SERIES", "nope"),
      about("ORGANISER", "nope"),
      about("CHURCH", "nope"),
    ])
      expect(await submitReport(target, member)).toEqual(NOT_FOUND);
  });

  it("outlives a Series its runner deletes", async () => {
    await submitReport(about("SERIES", "s1"), member);
    await prisma.series.delete({ where: { id: "s1" } });
    expect(await reports()).toHaveLength(1);
  });
});

describe("reporting a person", () => {
  const onChurch = { type: "CHURCH", id: "c1" } as const;
  const onEvent = { type: "EVENT", id: "e1" } as const;

  it("takes one who asked to help, with what they wrote", async () => {
    await prisma.user.update({
      where: { id: "u2" },
      data: { name: "Mina", image: "https://blob.test/u2.jpg" },
    });
    await prisma.accessRequest.create({
      data: {
        requesterId: "u2",
        resourceType: "CHURCH",
        churchId: "c1",
        message: "Rude words",
      },
    });
    expect(
      await submitReport(about("USER", "u2", { seenOn: onChurch }), admin)
    ).toEqual({});
    expect(await reports()).toEqual([
      expect.objectContaining({
        targetId: "u2",
        reportedUserId: "u2",
        snapshot: {
          name: "Mina",
          text: "Rude words",
          photoUrl: "https://blob.test/u2.jpg",
          seenOn: { ...onChurch, name: "Church c1" },
        },
      }),
    ]);
  });

  it("takes one who holds a role there", async () => {
    await prisma.grant.create({
      data: { userId: "u2", churchId: "c1", role: "CHURCH_TEAM" },
    });
    expect(
      await submitReport(about("USER", "u2", { seenOn: onChurch }), admin)
    ).toEqual({});
  });

  it("takes an Attendee, from anyone who may see who is coming", async () => {
    await attend("e1", "u2");
    const helper = as("u3", {
      event: [{ eventId: "e1", role: "EVENT_HELPER" }],
    });
    const report = about("USER", "u2", { seenOn: onEvent });
    expect(await submitReport(report, helper)).toEqual({});
    expect(await submitReport(report, member)).toEqual(NOT_FOUND);
  });

  it("finds nobody who isn't there, or whom the reporter can't see", async () => {
    const report = about("USER", "u2", { seenOn: onChurch });
    expect(await submitReport(report, admin)).toEqual(NOT_FOUND);
    await prisma.grant.create({
      data: { userId: "u2", churchId: "c1", role: "CHURCH_TEAM" },
    });
    expect(await submitReport(report, member)).toEqual(NOT_FOUND);
    expect(
      await submitReport(
        report,
        as("u3", { church: [{ churchId: "c2", role: "CHURCH_ADMIN" }] })
      )
    ).toEqual(NOT_FOUND);
  });

  it("refuses yourself", async () => {
    expect(
      await submitReport(about("USER", "admin", { seenOn: onChurch }), admin)
    ).toEqual({ error: "You can't report yourself." });
  });

  it("goes when that person's account does", async () => {
    await attend("e1", "u2");
    await submitReport(about("USER", "u2", { seenOn: onEvent }), admin);
    await prisma.user.delete({ where: { id: "u2" } });
    expect(await reports()).toEqual([]);
  });
});

describe("reporting again", () => {
  it("updates the open report", async () => {
    await submitReport(about("EVENT", "e1"), member);
    await submitReport(
      about("EVENT", "e1", { reason: "SEXUAL", note: "Look again" }),
      member
    );
    expect(await reports()).toEqual([
      expect.objectContaining({ reason: "SEXUAL", note: "Look again" }),
    ]);
  });

  it("keeps what was first reported, though it was edited since", async () => {
    await submitReport(about("EVENT", "e1"), member);
    await prisma.event.update({
      where: { id: "e1" },
      data: { description: "Cleaned up" },
    });
    await submitReport(about("EVENT", "e1", { note: "Look" }), member);
    expect(await reports()).toEqual([
      expect.objectContaining({
        note: "Look",
        snapshot: expect.objectContaining({ text: "Come along" }),
      }),
    ]);
  });

  it("makes one report of two sent at once", async () => {
    await Promise.all([
      submitReport(about("EVENT", "e1"), member),
      submitReport(about("EVENT", "e1"), member),
    ]);
    expect(await reports()).toHaveLength(1);
  });

  it("makes a new one once the last was dealt with", async () => {
    await submitReport(about("EVENT", "e1"), member);
    await prisma.report.updateMany({ data: { status: "DISMISSED" } });
    await submitReport(about("EVENT", "e1"), member);
    expect((await reports()).map((r) => r.status)).toEqual([
      "DISMISSED",
      "OPEN",
    ]);
  });

  const send19 = () =>
    prisma.report.createMany({
      data: Array.from({ length: 19 }, (_, i) => ({
        reporterId: "u1",
        targetType: "EVENT" as const,
        targetId: `x${i}`,
        reason: "SPAM" as const,
        snapshot: {},
      })),
    });

  it("holds to 20 a day when many are sent at once", async () => {
    await send19();
    await Promise.all([
      submitReport(about("EVENT", "e1"), member),
      submitReport(about("CHURCH", "c1"), member),
      submitReport(about("CHURCH", "c2"), member),
      submitReport(about("ORGANISER", "o1"), member),
      submitReport(about("SERIES", "s1"), member),
    ]);
    expect(await reports()).toHaveLength(20);
  });

  it("stops at 20 new reports in a day", async () => {
    await send19();
    expect(await submitReport(about("EVENT", "e1"), member)).toEqual({});
    expect(await submitReport(about("CHURCH", "c1"), member)).toEqual({
      error: "You've sent a lot of reports today. Try again tomorrow.",
    });
    expect(
      await submitReport(about("EVENT", "e1", { reason: "SEXUAL" }), member)
    ).toEqual({});
    expect(await submitReport(about("CHURCH", "c1"), as("u2"))).toEqual({});
  });

  it("keeps the report, unnamed, when its reporter leaves", async () => {
    await submitReport(about("EVENT", "e1"), member);
    await prisma.user.delete({ where: { id: "u1" } });
    expect(await reports()).toEqual([
      expect.objectContaining({ reporterId: null, status: "OPEN" }),
    ]);
  });
});

describe("telling platform admins", () => {
  const notice = () => triggerOf("CONTENT_REPORTED", "reported:EVENT:e1");
  async function send() {
    const t = await notice();
    if (!t) throw new Error("No notice");
    await fanOut({
      triggerId: t.id,
      generation: t.generation,
      fireAt: t.fireAt.toISOString(),
    });
  }

  it("tells them once per target, never who reported", async () => {
    await makeUser("root2");
    await prisma.platformRoleAssignment.create({
      data: { userId: "root2", role: "PLATFORM_ADMIN" },
    });
    await prisma.user.update({
      where: { id: "root2" },
      data: { name: "Reporter Name" },
    });
    await submitReport(about("EVENT", "e1"), as("root2"));
    await send();
    const told = await prisma.notification.findMany();
    expect(told.map((n) => n.userId)).toEqual(["root"]);
    expect(told[0]!.data).toEqual({
      name: "Youth Night",
      url: "/manage/reports/event/e1",
    });

    await submitReport(about("EVENT", "e1"), as("u2"));
    expect(await notice()).toMatchObject({
      generation: 0,
      firedAt: expect.any(Date),
    });
  });
});

describe("submitReportAction", () => {
  it("reports as the signed-in user, and refuses bad input", async () => {
    signInAs("u1");
    expect(await submitReportAction({ reason: "SPAM" })).toEqual({
      error: "Invalid input.",
    });
    expect(await submitReportAction(about("EVENT", "e1"))).toEqual({});
    expect(await reports()).toHaveLength(1);
  });
});
