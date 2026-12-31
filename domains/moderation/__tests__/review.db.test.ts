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
import { platformAdmin, signInAs } from "@/domains/roles/testing";
import { deleteSeries } from "@/domains/series/lifecycle";
import {
  as,
  makeChurch,
  makeEvent,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import {
  dismissReportsAction,
  markReportsHandledAction,
  removeReportedAction,
  restoreRemovedAction,
} from "../actions/reports";
import {
  countReportedTargets,
  getReportDetail,
  getReportGroups,
} from "../dal/reports";
import type { ReportTarget } from "../lib/targets";
import { submitReport } from "../reports";
import {
  dismissReports,
  markReportsHandled,
  removeReported,
  restoreRemoved,
} from "../review";

// What platform admins do with Reports (see GLOSSARY).

const root = as("root", { isPlatformAdmin: true });
const root2 = as("root2", { isPlatformAdmin: true });
const churchAdmin = as("admin", {
  church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
});
const e1: ReportTarget = { type: "EVENT", id: "e1" };
const e2: ReportTarget = { type: "EVENT", id: "e2" };
const s1: ReportTarget = { type: "SERIES", id: "s1" };
const c1: ReportTarget = { type: "CHURCH", id: "c1" };
const UNAUTHORISED = { error: "Unauthorised." };
const HANDLED = { error: "These reports have already been handled." };

const report = (target: ReportTarget, by = "u1", note?: string) =>
  submitReport({ target, reason: "SPAM", note }, as(by));
const statuses = async ({ type, id }: ReportTarget) =>
  (
    await prisma.report.findMany({ where: { targetType: type, targetId: id } })
  ).map((r) => r.status);

beforeEach(async () => {
  for (const id of ["root", "root2", "admin", "u1", "u2"]) await makeUser(id);
  await prisma.user.update({ where: { id: "u1" }, data: { name: "Sam" } });
  await prisma.user.update({ where: { id: "root" }, data: { name: "Root" } });
  await makeChurch("c1");
  await makeSeries("s1", "c1");
  await makeEvent({ id: "e1", churchId: "c1", createdById: "admin" });
  await makeEvent({ id: "e2", churchId: "c1" });
});

it("is only for platform admins", async () => {
  await report(e1);
  for (const who of [as(null), as("u2"), churchAdmin]) {
    expect(await dismissReports(e1, who)).toEqual(UNAUTHORISED);
    expect(await markReportsHandled(c1, who)).toEqual(UNAUTHORISED);
    expect(await removeReported(e1, "x", who)).toEqual(UNAUTHORISED);
    expect(await restoreRemoved(e1, who)).toEqual(UNAUTHORISED);
    expect(await getReportGroups(who.ability, "open")).toEqual([]);
    expect(await countReportedTargets(who.ability)).toBe(0);
    expect(await getReportDetail(who.ability, e1)).toBeNull();
  }
  expect(await statuses(e1)).toEqual(["OPEN"]);
});

describe("dismissing", () => {
  it("closes every open report on the target, and no other", async () => {
    await report(e1);
    await report(e1, "u2");
    await report(e2);
    expect(await dismissReports(e1, root)).toEqual({});
    expect(await prisma.report.findMany({ where: { targetId: "e1" } })).toEqual(
      [
        expect.objectContaining({
          status: "DISMISSED",
          resolvedById: "root",
          resolvedAt: expect.any(Date),
        }),
        expect.objectContaining({ status: "DISMISSED" }),
      ]
    );
    expect(await statuses(e2)).toEqual(["OPEN"]);
    expect(
      (await triggerOf("CONTENT_REPORTED", "reported:EVENT:e1"))?.withdrawnAt
    ).not.toBeNull();
  });

  it("lets one of two admins win", async () => {
    await report(e1);
    const results = await Promise.all([
      dismissReports(e1, root),
      dismissReports(e1, root2),
    ]);
    expect(results).toEqual(expect.arrayContaining([{}, HANDLED]));
  });

  it("lets one of a dismissal and a removal win", async () => {
    await report(e1);
    const results = await Promise.all([
      dismissReports(e1, root),
      removeReported(e1, "Not real", root2),
    ]);
    expect(results).toEqual(expect.arrayContaining([{}, HANDLED]));
    const { removedAt } = await prisma.event.findUniqueOrThrow({
      where: { id: "e1" },
    });
    const [status] = await statuses(e1);
    expect(status).toBe(removedAt ? "REMOVED" : "DISMISSED");
  });
});

it("marks reports of a Church as handled", async () => {
  await report(c1);
  expect(await markReportsHandled(c1, root)).toEqual({});
  expect(await statuses(c1)).toEqual(["HANDLED"]);
});

describe("removing", () => {
  it("removes the Event and closes its reports", async () => {
    await report(e1);
    expect(await removeReported(e1, "Not real", root)).toEqual({});
    expect(await statuses(e1)).toEqual(["REMOVED"]);
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: "e1" } })
    ).toMatchObject({ removedById: "root", removalReason: "Not real" });
  });

  it("leaves the reports open when there is nothing to remove", async () => {
    await report(s1);
    await prisma.series.delete({ where: { id: "s1" } });
    expect(await removeReported(s1, "Not real", root)).toEqual({
      error: "Series not found.",
    });
    expect(await statuses(s1)).toEqual(["OPEN"]);
  });

  it("is only for Events and Series", async () => {
    await report(c1);
    expect(await removeReported(c1, "x", root)).toEqual({
      error: "Only an event or a series can be removed.",
    });
    expect(await statuses(c1)).toEqual(["OPEN"]);
  });
});

it("restores, and leaves the reports closed", async () => {
  await report(s1);
  await removeReported(s1, "Not real", root);
  expect(await restoreRemoved(s1, root)).toEqual({});
  expect(
    (await prisma.series.findUniqueOrThrow({ where: { id: "s1" } })).removedAt
  ).toBeNull();
  expect(await statuses(s1)).toEqual(["REMOVED"]);
});

describe("the list", () => {
  it("groups open reports by target, longest waiting first", async () => {
    await report(s1);
    await report(e1);
    await report(e1, "u2");
    expect(await getReportGroups(root.ability, "open")).toEqual([
      expect.objectContaining({ target: s1, name: "Series s1", count: 1 }),
      expect.objectContaining({
        target: e1,
        name: "Event e1",
        count: 2,
        reason: "SPAM",
        status: "OPEN",
      }),
    ]);
    expect(await countReportedTargets(root.ability)).toBe(2);
    expect(await getReportGroups(root.ability, "done")).toEqual([]);
  });

  it("moves a target to done, latest first, until it is reported again", async () => {
    await report(e1);
    await report(e2);
    await dismissReports(e1, root);
    await removeReported(e2, "Not real", root);
    const done = await getReportGroups(root.ability, "done");
    expect(done.map((g) => [g.target.id, g.status])).toEqual([
      ["e2", "REMOVED"],
      ["e1", "DISMISSED"],
    ]);
    expect(await countReportedTargets(root.ability)).toBe(0);

    await report(e1, "u2");
    const open = await getReportGroups(root.ability, "open");
    expect(open.map((g) => [g.target.id, g.count])).toEqual([["e1", 1]]);
    expect(
      (await getReportGroups(root.ability, "done")).map((g) => g.target.id)
    ).toEqual(["e2"]);
  });
});

describe("the detail", () => {
  it("shows the target and every report on it, newest first", async () => {
    await prisma.user.update({
      where: { id: "admin" },
      data: { name: "Mark" },
    });
    await report(e1, "u1", "First");
    await dismissReports(e1, root);
    await report(e1, "u2", "Second");
    expect(await getReportDetail(root.ability, e1)).toMatchObject({
      target: e1,
      snapshot: { name: "Event e1" },
      exists: true,
      removed: null,
      inRemovedSeries: null,
      createdByName: "Mark",
      reports: [
        { reporterName: null, note: "Second", status: "OPEN" },
        {
          reporterName: "Sam",
          note: "First",
          status: "DISMISSED",
          resolvedByName: "Root",
          resolvedAt: expect.any(Date),
        },
      ],
    });
  });

  it("shows what an earlier report saw, when it was edited since", async () => {
    await prisma.event.update({
      where: { id: "e1" },
      data: { description: "Rude words" },
    });
    await report(e1);
    await prisma.event.update({
      where: { id: "e1" },
      data: { description: "Cleaned up" },
    });
    await report(e1, "u2");
    expect(await getReportDetail(root.ability, e1)).toMatchObject({
      snapshot: { text: "Cleaned up" },
      reports: [{ saw: null }, { saw: { text: "Rude words" } }],
    });
  });

  it("tells a removed Event from a session of a removed Series", async () => {
    await makeEvent({ id: "session", churchId: "c1", seriesId: "s1" });
    const session: ReportTarget = { type: "EVENT", id: "session" };
    await report(session);
    await report(s1);
    await report(e1);
    await removeReported(s1, "Not real", root);
    await removeReported(e1, "Not real", root);
    expect(await getReportDetail(root.ability, session)).toMatchObject({
      removed: null,
      inRemovedSeries: "s1",
    });
    expect(await getReportDetail(root.ability, e1)).toMatchObject({
      removed: { at: expect.any(Date), reason: "Not real" },
      inRemovedSeries: null,
    });
  });

  it("still opens, and closes, for a Series its runner deleted", async () => {
    await report(s1);
    // Only a Series without published sessions can be deleted.
    await prisma.event.updateMany({ data: { seriesId: null } });
    expect(await deleteSeries("s1", churchAdmin)).toEqual({});
    expect(await getReportDetail(root.ability, s1)).toMatchObject({
      exists: false,
      snapshot: { name: "Series s1" },
    });
    expect(await dismissReports(s1, root)).toEqual({});
  });

  it("is null for a target nobody reported", async () => {
    expect(await getReportDetail(root.ability, e2)).toBeNull();
  });
});

describe("the actions", () => {
  beforeEach(() => signInAs("root", platformAdmin()));

  it("refuse bad input", async () => {
    const invalid = { error: "Invalid input." };
    expect(await dismissReportsAction({ type: "X", id: "e1" })).toEqual(
      invalid
    );
    expect(await markReportsHandledAction(null)).toEqual(invalid);
    expect(await restoreRemovedAction({})).toEqual(invalid);
    expect(await removeReportedAction({ target: e1, reason: "  " })).toEqual(
      invalid
    );
  });

  it("act as the signed-in user", async () => {
    await report(e1);
    await report(e2);
    await report(c1);
    expect(
      await removeReportedAction({ target: e1, reason: "Not real" })
    ).toEqual({});
    expect(await restoreRemovedAction(e1)).toEqual({});
    expect(await dismissReportsAction(e2)).toEqual({});
    expect(await markReportsHandledAction(c1)).toEqual({});
    expect(await prisma.report.count({ where: { resolvedById: "root" } })).toBe(
      3
    );
  });
});
