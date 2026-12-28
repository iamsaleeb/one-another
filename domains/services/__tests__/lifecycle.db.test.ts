// Saving a Church's services against a real database: who may, what each change
// does, and which pages it makes stale.
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { addDays } from "@/lib/coptic-calendar";
import {
  cancelFeastDate,
  cancelWeeklyDate,
  createDatedService,
  createFeastService,
  createWeeklyService,
  deleteDatedService,
  deleteFeastService,
  deleteWeeklyService,
  restoreFeastDate,
  restoreWeeklyDate,
  saveDatedService,
  saveFeastService,
  savePassionWeek,
  saveWeeklyService,
} from "../lifecycle";
import { cancellableDates, churchNow, nextFeastDates } from "../schedule";
import {
  as,
  makeChurch,
  makeDatedService,
  makeFeastService,
  makePassionWeekService,
  makeUser,
  makeWeeklyService,
} from "@/test/db/factories";

const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

const fields = {
  name: "VESPERS" as const,
  customName: "",
  language: "" as const,
  note: "",
  startTime: "18:00",
  endTime: "19:00",
};
const weekly = { ...fields, day: "SATURDAY" as const };

const feast = {
  name: "NATIVITY" as const,
  language: "" as const,
  note: "",
  startTime: "19:00",
  endTime: "00:00",
};

// The Church's clock, which the tests' Church takes from Sydney.
const now = () => churchNow(new Date(), "Australia/Sydney");
const today = () => now().day;
const passion = (
  services: Array<Partial<typeof fields>> = [],
  loadedIds: string[] = []
) => ({
  loadedIds,
  services: services.map((s) => ({
    ...fields,
    day: "GOOD_FRIDAY" as const,
    ...s,
  })),
});

const REPEAT = { error: "That service is already listed." };

beforeEach(async () => {
  jest.clearAllMocks();
  await makeChurch("c1");
  await makeChurch("c2");
  await makeUser("admin");
});

describe("who may change services", () => {
  const team = () =>
    as("u1", { church: [{ churchId: "c1", role: "CHURCH_TEAM" }] });
  const otherAdmin = () =>
    as("u2", { church: [{ churchId: "c2", role: "CHURCH_ADMIN" }] });
  const guest = () => as(null);

  it.each([
    ["the Church team", team],
    ["another Church's admin", otherAdmin],
    ["a guest", guest],
  ])("refuses %s everything", async (_who, who) => {
    const date = cancellableDates("SUNDAY", today())[0];
    await makeWeeklyService("w1", "c1", {
      cancellations: { create: { date } },
    } as object);
    await makeDatedService("d1", "c1", { date: addDays(today(), 3) });
    const [feastDate, laterDate] = nextFeastDates(
      { ...feast, name: "KIAHK_PRAISES" },
      { day: "2026-12-01", time: "00:00" }
    );
    await makeFeastService("f1", "c1", {
      name: "KIAHK_PRAISES",
      cancellations: { create: { date: feastDate } },
    } as object);
    await makePassionWeekService("p1", "c1");
    const date2 = addDays(today(), 5);
    const read = async () => [
      await prisma.weeklyService.findMany({ include: { cancellations: true } }),
      await prisma.feastService.findMany({ include: { cancellations: true } }),
      await prisma.passionWeekService.findMany(),
      await prisma.datedService.findMany(),
    ];
    const before = await read();

    const results = [
      await createWeeklyService("c1", weekly, who()),
      await saveWeeklyService("w1", weekly, who()),
      await deleteWeeklyService("w1", who()),
      await cancelWeeklyDate(
        "w1",
        cancellableDates("SUNDAY", today())[1]!,
        who()
      ),
      await restoreWeeklyDate("w1", date!, who()),
      await createFeastService("c1", feast, who()),
      await saveFeastService("f1", feast, who()),
      await deleteFeastService("f1", who()),
      await cancelFeastDate("f1", laterDate!, who()),
      await restoreFeastDate("f1", feastDate!, who()),
      await createDatedService("c1", { ...fields, date: date2 }, who()),
      await saveDatedService("d1", { ...fields, date: date2 }, who()),
      await deleteDatedService("d1", who()),
      await savePassionWeek("c1", passion([{}], ["p1"]), who()),
    ];

    expect(results).toEqual(results.map(() => ({ error: "Unauthorised." })));
    expect(await read()).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("lets a platform admin", async () => {
    expect(
      await createWeeklyService(
        "c1",
        weekly,
        as("admin", { isPlatformAdmin: true })
      )
    ).toEqual({});
  });

  it("says when there is nothing to change", async () => {
    const missing = { error: "Service not found." };
    expect(await deleteWeeklyService("gone", admin())).toEqual(missing);
    expect(await deleteFeastService("gone", admin())).toEqual(missing);
    expect(await deleteDatedService("gone", admin())).toEqual(missing);
    expect(
      await createWeeklyService(
        "gone",
        weekly,
        as("admin", { isPlatformAdmin: true })
      )
    ).toEqual({ error: "Church not found." });
  });
});

describe("weekly services", () => {
  it("are created, edited and deleted, refreshing the Church's page", async () => {
    expect(await createWeeklyService("c1", weekly, admin())).toEqual({});
    const { id } = await prisma.weeklyService.findFirstOrThrow();
    expect(staleTags()).toEqual(["church-c1"]);

    expect(
      await saveWeeklyService(id, { ...weekly, startTime: "17:00" }, admin())
    ).toEqual({});
    expect(await prisma.weeklyService.findMany()).toEqual([
      expect.objectContaining({
        ...weekly,
        churchId: "c1",
        startTime: "17:00",
      }),
    ]);

    expect(await deleteWeeklyService(id, admin())).toEqual({});
    expect(await prisma.weeklyService.count()).toBe(0);
    expect(staleTags()).toEqual(["church-c1", "church-c1", "church-c1"]);
  });

  it("refuse an exact repeat, but not another language", async () => {
    await createWeeklyService("c1", weekly, admin());
    expect(await createWeeklyService("c1", weekly, admin())).toEqual(REPEAT);
    expect(
      await createWeeklyService(
        "c1",
        { ...weekly, language: "ARABIC" },
        admin()
      )
    ).toEqual({});
  });

  it("lose their cancelled dates when they move to another day", async () => {
    await makeWeeklyService("w1", "c1");
    const [date] = cancellableDates("SUNDAY", today());
    await cancelWeeklyDate("w1", date!, admin());
    const cancelled = () => prisma.weeklyServiceCancellation.count();

    await saveWeeklyService("w1", { ...weekly, day: "SUNDAY" }, admin());
    expect(await cancelled()).toBe(1);
    await saveWeeklyService("w1", { ...weekly, day: "MONDAY" }, admin());
    expect(await cancelled()).toBe(0);
  });

  it("are cancelled for one of their next dates, and put back", async () => {
    await makeWeeklyService("w1", "c1");
    const [date] = cancellableDates("SUNDAY", today());
    expect(await cancelWeeklyDate("w1", date!, admin())).toEqual({});
    expect(await cancelWeeklyDate("w1", date!, admin())).toEqual({});
    expect(await prisma.weeklyServiceCancellation.count()).toBe(1);
    expect(await cancelWeeklyDate("w1", addDays(date!, 1), admin())).toEqual({
      error: "Pick one of its next dates.",
    });
    expect(await restoreWeeklyDate("w1", date!, admin())).toEqual({});
    expect(await prisma.weeklyServiceCancellation.count()).toBe(0);
  });
});

describe("feasts", () => {
  const saved = () =>
    prisma.feastService.findMany({ include: { cancellations: true } });

  it("are created, edited and deleted, refreshing the Church's page", async () => {
    expect(await createFeastService("c1", feast, admin())).toEqual({});
    const id = (await saved())[0]!.id;
    expect(
      await saveFeastService(id, { ...feast, startTime: "20:00" }, admin())
    ).toEqual({});
    expect(await saved()).toEqual([
      expect.objectContaining({ ...feast, churchId: "c1", startTime: "20:00" }),
    ]);
    expect(await createFeastService("c1", feast, admin())).toEqual({});
    expect(await createFeastService("c1", feast, admin())).toEqual(REPEAT);
    expect(await deleteFeastService(id, admin())).toEqual({});
    expect(await saved()).toHaveLength(1);
    expect(staleTags()).toEqual(Array(4).fill("church-c1"));
  });

  it("are cancelled for one of their next dates, and put back", async () => {
    await makeFeastService("f1", "c1");
    const [date] = nextFeastDates(feast, now());
    expect(await cancelFeastDate("f1", date!, admin())).toEqual({});
    expect(await cancelFeastDate("f1", date!, admin())).toEqual({});
    expect((await saved())[0]!.cancellations).toHaveLength(1);
    expect(await cancelFeastDate("f1", addDays(date!, 1), admin())).toEqual({
      error: "Pick one of its next dates.",
    });
    expect(await restoreFeastDate("f1", date!, admin())).toEqual({});
    expect((await saved())[0]!.cancellations).toEqual([]);
  });

  it("lose their cancelled dates when they become another feast", async () => {
    await makeFeastService("f1", "c1");
    await cancelFeastDate("f1", nextFeastDates(feast, now())[0]!, admin());
    await saveFeastService("f1", { ...feast, note: "Kids" }, admin());
    expect((await saved())[0]!.cancellations).toHaveLength(1);
    await saveFeastService("f1", { ...feast, name: "EPIPHANY" }, admin());
    expect((await saved())[0]!.cancellations).toEqual([]);
  });
});

describe("dated services", () => {
  it("are created, edited and deleted", async () => {
    const date = addDays(today(), 7);
    expect(
      await createDatedService("c1", { ...fields, date: today() }, admin())
    ).toEqual({});
    const { id } = await prisma.datedService.findFirstOrThrow();
    expect(await saveDatedService(id, { ...fields, date }, admin())).toEqual(
      {}
    );
    expect(await prisma.datedService.findMany()).toEqual([
      expect.objectContaining({ ...fields, churchId: "c1", date }),
    ]);
    expect(
      await createDatedService("c1", { ...fields, date }, admin())
    ).toEqual(REPEAT);
    expect(await deleteDatedService(id, admin())).toEqual({});
    expect(await prisma.datedService.count()).toBe(0);
    expect(staleTags()).toEqual(Array(3).fill("church-c1"));
  });

  it("refuse a day that has passed", async () => {
    const past = { fieldErrors: { date: ["Pick a day that hasn't passed."] } };
    const input = { ...fields, date: addDays(today(), -1) };
    await makeDatedService("d1", "c1", { date: today() });
    expect(await createDatedService("c1", input, admin())).toEqual(past);
    expect(await saveDatedService("d1", input, admin())).toEqual(past);
  });
});

describe("Passion Week", () => {
  const ids = async () =>
    (await prisma.passionWeekService.findMany({ orderBy: { id: "asc" } })).map(
      (s) => s.id
    );

  it("replaces what the form loaded, and nothing else", async () => {
    await makePassionWeekService("loaded", "c1");
    // Added by someone else since the form was opened.
    await makePassionWeekService("added", "c1", { note: "Kids" });

    expect(
      await savePassionWeek(
        "c1",
        passion(
          [{ language: "ARABIC" as "" }, { startTime: "20:00" }],
          ["loaded"]
        ),
        admin()
      )
    ).toEqual({});

    const left = await ids();
    expect(left).toHaveLength(3);
    expect(left).toContain("added");
    expect(left).not.toContain("loaded");
    expect(staleTags()).toEqual(["church-c1"]);
  });

  it("changes nothing when what the form loaded isn't there any more", async () => {
    // Saved by someone else since the form was opened, so under a new id.
    await makePassionWeekService("theirs", "c1");
    // Never this form's to change, whatever ids it is sent.
    await makePassionWeekService("other", "c2");

    for (const id of ["gone", "other"])
      expect(
        await savePassionWeek("c1", passion([{}], ["theirs", id]), admin())
      ).toEqual(expect.objectContaining({ stale: true }));

    expect(await ids()).toEqual(["other", "theirs"]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("changes nothing when a service is listed twice", async () => {
    await makePassionWeekService("loaded", "c1");
    expect(
      await savePassionWeek("c1", passion([{}, {}], ["loaded"]), admin())
    ).toEqual(REPEAT);
    expect(await ids()).toEqual(["loaded"]);
  });
});
