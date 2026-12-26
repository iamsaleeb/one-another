// Saving a Church's services against a real database: who may, what each change
// does, and which pages it makes stale.
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { addDays, passionWeek } from "@/lib/coptic-calendar";
import {
  cancelWeeklyDate,
  createDatedServices,
  createWeeklyService,
  deleteDatedService,
  deleteWeeklyService,
  restoreWeeklyDate,
  saveDatedService,
  savePassionWeek,
  saveWeeklyService,
} from "../lifecycle";
import { cancellableDates, churchNow } from "../schedule";
import {
  as,
  makeChurch,
  makeDatedService,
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

// The Church's day, which the tests' Church takes from Sydney.
const today = () => churchNow(new Date(), "Australia/Sydney").day;
const week = () => passionWeek(today());
const passion = (services: Array<Partial<typeof fields>> = [], patch = {}) => ({
  from: week().from,
  loadedIds: [] as string[],
  services: services.map((s) => ({ ...fields, date: week().to, ...s })),
  ...patch,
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
    const dates = [addDays(today(), 5)];
    const read = async () => [
      await prisma.weeklyService.findMany({ include: { cancellations: true } }),
      await prisma.datedService.findMany(),
    ];
    const before = await read();

    const results = [
      await createWeeklyService("c1", weekly, who()),
      await saveWeeklyService("w1", weekly, who()),
      await deleteWeeklyService("w1", who()),
      await cancelWeeklyDate(
        "w1",
        cancellableDates("SUNDAY", today())[1],
        who()
      ),
      await restoreWeeklyDate("w1", date, who()),
      await createDatedServices("c1", { ...fields, dates }, who()),
      await saveDatedService("d1", { ...fields, dates }, who()),
      await deleteDatedService("d1", who()),
      await savePassionWeek("c1", passion([{}], { loadedIds: ["d1"] }), who()),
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
    await cancelWeeklyDate("w1", date, admin());
    const cancelled = () => prisma.weeklyServiceCancellation.count();

    await saveWeeklyService("w1", { ...weekly, day: "SUNDAY" }, admin());
    expect(await cancelled()).toBe(1);
    await saveWeeklyService("w1", { ...weekly, day: "MONDAY" }, admin());
    expect(await cancelled()).toBe(0);
  });

  it("are cancelled for one of their next dates, and put back", async () => {
    await makeWeeklyService("w1", "c1");
    const [date] = cancellableDates("SUNDAY", today());
    expect(await cancelWeeklyDate("w1", date, admin())).toEqual({});
    expect(await cancelWeeklyDate("w1", date, admin())).toEqual({});
    expect(await prisma.weeklyServiceCancellation.count()).toBe(1);
    expect(await cancelWeeklyDate("w1", addDays(date, 1), admin())).toEqual({
      error: "Pick one of its next dates.",
    });
    expect(await restoreWeeklyDate("w1", date, admin())).toEqual({});
    expect(await prisma.weeklyServiceCancellation.count()).toBe(0);
  });
});

describe("dated services", () => {
  const inDays = (...days: number[]) => days.map((n) => addDays(today(), n));

  it("are created on several dates, edited and deleted", async () => {
    const dates = inDays(0, 7, 14);
    expect(
      await createDatedServices("c1", { ...fields, dates }, admin())
    ).toEqual({});
    const rows = await prisma.datedService.findMany({
      orderBy: { date: "asc" },
    });
    expect(rows.map((r) => r.date)).toEqual(dates);

    const moved = inDays(8);
    expect(
      await saveDatedService(rows[1].id, { ...fields, dates: moved }, admin())
    ).toEqual({});
    expect(await deleteDatedService(rows[0].id, admin())).toEqual({});
    expect(
      (await prisma.datedService.findMany({ orderBy: { date: "asc" } })).map(
        (r) => r.date
      )
    ).toEqual([moved[0], dates[2]]);
    expect(new Set(staleTags())).toEqual(new Set(["church-c1"]));
  });

  it("are all saved, or none when one is a repeat", async () => {
    const [first, second] = inDays(7, 14);
    await createDatedServices("c1", { ...fields, dates: [second] }, admin());
    expect(
      await createDatedServices(
        "c1",
        { ...fields, dates: [first, second] },
        admin()
      )
    ).toEqual(REPEAT);
    expect(await prisma.datedService.count()).toBe(1);
  });

  it("refuse a day that has passed", async () => {
    const past = {
      fieldErrors: { dates: ["Pick a day that hasn't passed."] },
    };
    const dates = inDays(-1);
    await makeDatedService("d1", "c1", { date: today() });
    expect(
      await createDatedServices("c1", { ...fields, dates }, admin())
    ).toEqual(past);
    expect(await saveDatedService("d1", { ...fields, dates }, admin())).toEqual(
      past
    );
  });
});

describe("Passion Week", () => {
  it("replaces what the form loaded, and nothing else", async () => {
    const { from } = week();
    await makeDatedService("loaded", "c1", { date: from });
    // Added by someone else since the form was opened.
    await makeDatedService("added", "c1", { date: from, note: "Kids" });

    expect(
      await savePassionWeek(
        "c1",
        passion([{ language: "ARABIC" as "" }, { startTime: "20:00" }], {
          loadedIds: ["loaded"],
        }),
        admin()
      )
    ).toEqual({});

    const left = await prisma.datedService.findMany();
    expect(left).toHaveLength(3);
    const ids = left.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["added"]));
    expect(ids).not.toContain("loaded");
    expect(staleTags()).toEqual(["church-c1"]);
  });

  it("changes nothing when what the form loaded isn't there any more", async () => {
    const { from } = week();
    const changed = expect.objectContaining({ stale: true });
    // Saved by someone else since the form was opened, so under a new id.
    await makeDatedService("theirs", "c1", { date: from });
    // Never this form's to change, whatever ids it is sent.
    await makeDatedService("outside", "c1", { date: addDays(from, -1) });
    await makeDatedService("other", "c2", { date: from });

    for (const id of ["gone", "outside", "other"])
      expect(
        await savePassionWeek(
          "c1",
          passion([{}], { loadedIds: ["theirs", id] }),
          admin()
        )
      ).toEqual(changed);

    const left = await prisma.datedService.findMany({ orderBy: { id: "asc" } });
    expect(left.map((s) => s.id)).toEqual(["other", "outside", "theirs"]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("changes nothing when a service is listed twice", async () => {
    await makeDatedService("loaded", "c1", { date: week().from });
    expect(
      await savePassionWeek(
        "c1",
        passion([{}, {}], { loadedIds: ["loaded"] }),
        admin()
      )
    ).toEqual(REPEAT);
    expect((await prisma.datedService.findMany()).map((s) => s.id)).toEqual([
      "loaded",
    ]);
  });

  it("is only for the current or next one", async () => {
    const over = {
      error: "That Passion Week is over. Reload to see the next one.",
      stale: true,
    };
    const lastYear = addDays(week().from, -364);
    expect(
      await savePassionWeek("c1", passion([{}], { from: lastYear }), admin())
    ).toEqual(over);
    const outside = passion([{}]);
    outside.services[0].date = addDays(week().to, 1);
    expect(await savePassionWeek("c1", outside, admin())).toEqual(over);
  });

  it("still takes its earlier days once it has begun", async () => {
    jest.useFakeTimers({
      now: new Date("2027-04-29T00:00:00Z"),
      doNotFake: ["nextTick", "setImmediate", "setTimeout", "setInterval"],
    });
    try {
      const input = passion([{}]);
      input.services[0].date = "2027-04-25";
      expect(await savePassionWeek("c1", input, admin())).toEqual({});
    } finally {
      jest.useRealTimers();
    }
  });
});
